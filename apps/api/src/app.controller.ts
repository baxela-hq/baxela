import { Controller, Get } from '@nestjs/common';

// Phase C boot-verification route — removed when D lands the real foundation.
@Controller()
export class AppController {
    @Get()
    scaffold(): { app: string; status: string } {
        return { app: 'baxela-api', status: 'phase-c-scaffold' };
    }
}
