-- Plan the customer came from while the charge of an upgrade is still unpaid. Stripe applies the new price even when
-- the card is declined, so a failed charge must leave the organisation on this plan and not on the dearer one.
-- NULL = nothing pending. Cleared by the next paid invoice. Additive.
ALTER TABLE subscriptions ADD COLUMN upgrade_from_plan TEXT;
