import { z } from "zod";
import { concepts, registry } from "../../domain/intelligence/concepts";
export function expansion(raw: unknown) {
  const query = z.string().trim().min(2).max(500).parse(raw);
  const direct = concepts(query).map((c) => c.id);
  const adjacent = registry
    .filter((c) => direct.includes(c.id))
    .flatMap((c) =>
      c.relations
        .filter((r) => ["BROADER_CONCEPT", "RELATED_CONCEPT", "NARROWER_CONCEPT"].includes(r.relation))
        .map((r) => r.target),
    );
  const terms = (ids: string[]) =>
    registry
      .filter((c) => ids.includes(c.id))
      .flatMap((c) => [c.name, ...c.aliases])
      .map((s) => s.toLowerCase());
  const words =
    query
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]{2,50}/gu)
      ?.slice(0, 20) ?? [];
  return { direct, adjacent, terms: terms(direct), related: terms(adjacent), words };
}
export function retrievalQuery(raw: unknown, prefix = false) {
  const e = expansion(raw);
  // The broad index predicate only narrows candidates. Recheck fields on one approved claim.
  const terms = [...new Set([...e.terms, ...e.related])];
  const words = e.words.join(" | ");
  const parts = [
    "to_tsquery('simple',nullif($1,''))",
    ...terms.map((_, i) => "plainto_tsquery('simple',$" + (4 + i) + ")"),
  ];
  const published = `from supplier s join passport pp on pp.org=s.org and pp.profile=s.id and pp.version=s.published where s.managed and s.lifecycle='PUBLISHED' and s."optIn" and not s.private`;
  const prefilter = words
    ? " and jsonb_to_tsvector('simple'::regconfig, pp.\"publicView\"->'claims', '[\"string\"]'::jsonb) @@ (" +
      parts.join(" || ") +
      ")"
    : "";
  return {
    values: [words, e.terms, e.related, ...(words ? terms : [])],
    text: `with approved as (
 select pp.id,pp.version,pp."publicView"->>'name' as supplier,k,ordinality as pos
 from (select pp.id,pp.version,pp."publicView" ${published} ${prefix ? "order by pp.id limit 100" : ""}) pp
 cross join lateral jsonb_array_elements(pp."publicView"->'claims') with ordinality x(k,ordinality)
 where k->>'support'<>'UNSUPPORTED'${prefilter}
 )
 select a.*,hits.* from approved a cross join lateral (
 select bool_or(lower(val)=any($2::text[])) as direct,bool_or(lower(val)=any($3::text[])) as related,
 bool_or(lex) as lexical,array_agg(distinct field order by field) as fields
 from (select field,val,to_tsvector('simple',val) @@ to_tsquery('simple',nullif($1,'')) as lex
 from jsonb_each(k) f(field,item) cross join lateral jsonb_array_elements_text(case when jsonb_typeof(item)='array' then item else jsonb_build_array(item) end) v(val)
 where field in ('name','process','products','materials','customization','category')) terms
 where lex or lower(val)=any($2::text[]) or lower(val)=any($3::text[])
 ) hits where hits.fields is not null
 order by direct desc,lexical desc,related desc,a.id,a.pos limit 25`,
  };
}

// When 25 claims in the ordered eligible prefix tie at the highest possible
// rank, no later passport ID can displace them. Otherwise run the full query.
export function seedQuery(raw: string) {
  const global = retrievalQuery(raw),
    prefix = retrievalQuery(raw, true),
    e = expansion(raw);
  if (!e.words.length || e.related.length) return global;
  const win = e.terms.length ? "direct and lexical" : "lexical";
  return {
    values: global.values,
    text: `with first_hits as materialized (${prefix.text}),
 proof as materialized (select count(*)=25 and bool_and(${win}) ok from first_hits)
 select id from first_hits where (select ok from proof)
 union all (select id from (${global.text}) all_hits limit (select case when ok then 0 else 25 end from proof))`,
  };
}
