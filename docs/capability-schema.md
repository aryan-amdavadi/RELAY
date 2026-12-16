# Capability records

The existing capability table holds tenant, supplier, process, quantity bounds, unit, materials, customization, lead and capacity notes, observation, expiry and revision. The validated specification also carries product, taxonomy, description, material properties, dimension ranges, personalization, quality, tolerances, setup, inputs, outputs, predecessors, successors, region, execution, visibility, support, exclusions and conditions. Unset bounds stay unknown. Comma-separated entries preserve the original field in the snapshot.

Each save appends a schema-versioned capability_revision. Editing increments the revision, so old evidence and planning entries cannot substantiate a changed claim. Restore appends a private draft. It cannot revive a verification or reserve production. The last submitted approved catalog revision remains independent until replaced or withdrawn.

SUPPORTED, UNSUPPORTED, CONDITIONAL and UNKNOWN refer to the specified process. Negative statements and quantity violations override positive declarations. Conditional support needs an explanation. Incomparable units and absent bounds cannot establish a quantity match. Text conditions require human review.
