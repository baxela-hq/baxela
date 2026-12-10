// The morph discriminator stored in the spatie pivots
// (model_has_roles.model_type / model_has_permissions.model_type). Laravel's
// `(new User)->getMorphClass()` returns the model FQCN — verified against the
// live oracle (`SELECT DISTINCT model_type` → `Modules\Auth\Models\User`).
// Reproduced verbatim so pivot rows written by the port resolve under Laravel
// semantics and the (§10 row 103) morph discipline holds.
export const USER_MORPH_TYPE = 'Modules\\Auth\\Models\\User';
