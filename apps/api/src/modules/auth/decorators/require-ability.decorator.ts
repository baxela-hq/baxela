// Sanctum CheckAbilities equivalent (K): a machine route declares the single
// ability its token must carry. Enforced inside MachineTokenGuard (which
// already holds the resolved token row).
import { SetMetadata } from '@nestjs/common';

export const REQUIRED_ABILITY_METADATA = 'baxela:required-ability';

export const RequireAbility = (ability: string) => SetMetadata(REQUIRED_ABILITY_METADATA, ability);
