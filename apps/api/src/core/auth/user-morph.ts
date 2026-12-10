// The morph discriminator stored in the spatie pivots
// (model_has_roles.model_type / model_has_permissions.model_type) AND in
// personal_access_tokens.tokenable_type for user tokens. Laravel's
// `(new User)->getMorphClass()` returns the model FQCN — verified against the
// live oracle (`SELECT DISTINCT model_type` → `Modules\Auth\Models\User`).
// Kernel-level so both core (token resolution) and the Auth module can share
// it without a core→module import.
export const USER_MORPH_TYPE = 'Modules\\Auth\\Models\\User';
