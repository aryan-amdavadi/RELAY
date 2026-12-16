# Supplier portal

Run the commands in [local development](local-development.md). Use a synthetic account, create an organization under Team and select Supplier workspace. The same login and active organization serve both workspaces. The portal lives at /supplier. The buyer catalog lives at /suppliers. The fictional lab at /supplier-demo simulates three suppliers in memory without publishing database records or creating quotations.

Owners and admins operate the portal. Overview shows the stored lifecycle, capability counts, review queue, evidence approaching expiry, number of schedule entries and five recent changes. Activity expands to 30 changes. The settings reference identifies this supplier for a local operator. Archiving withdraws the passport. Reopening returns to draft. A reviewer must reinstate a suspended supplier before ordinary editing resumes.

Changes include the current portal version. If an edit conflicts with another session, reload and review the new state before reapplying. Only submitted steps and forms are saved. There are no inquiry, order or reservation modules.
