# Capability Graph

The server reads a single manager-authorized tenant. Supplier, facility, machine, claim and evidence records supply stable vertices. Processes, products, materials, regions and specifications are derived from stored statements. Identical typed labels share one local vertex. process_edge stores configurable workflow relationships. There is no second graph database.

The [graph contract](../src/domain/capability-graph/graph.ts) checks endpoint types, ownership, duplicates, self-links and dangling references. Edges carry provenance, tenant, private visibility, revision, state and validity where known. Only mandatory DEPENDS_ON must be acyclic. Cycle validation fails closed beyond 500 visited prerequisites. A walk returns at most 200 vertices and follows at most six hops. Projection is limited to 200 vertices and 400 relationships after constructing one supplier graph. Large individual suppliers will need incremental server-side expansion.

In Processes, choose a source, dependency or successor, and target. Record optional order, transfer, setup and quality requirements. A named prerequisite remains unresolved unless linked to an active, unexpired, unconditional, in-house supported process. Subcontracted steps and unsupported personalization need separate review. Nothing selects an external supplier.

Use the graph explorer to select a node, filter, drag, zoom and collapse. The diagram draws up to seven neighbors. The relationship and node lists expose the projected records with keyboard controls. Buyers never receive this graph.
