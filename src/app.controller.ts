import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  constructor() { }

  @Get()
  controllerGetHello() {
    return { "message": "hello" }
  }
}
