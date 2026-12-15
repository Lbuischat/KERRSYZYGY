import { Controller, Get } from "@nestjs/common";
import { CHARACTER_RULES } from "./character-rules";
@Controller("characters")
export class CharactersController {
  @Get("catalog") catalog() {
    return { characters: CHARACTER_RULES };
  }
}
