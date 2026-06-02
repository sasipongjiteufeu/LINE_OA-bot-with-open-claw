import { Body, Controller, Delete, Param, Patch, Post } from '@nestjs/common';
import { LoginService } from './login.service';
import { CreateLoginDto } from './dto/create-login.dto';
import { UpdateLoginDto } from './dto/update-login.dto';

@Controller('login')
export class LoginController {
  constructor(private readonly loginService: LoginService) {}

  @Post('list')
  findAll() {
    return this.loginService.findAll();
  }

  @Post()
  create(@Body() createLoginDto: CreateLoginDto) {
    return this.loginService.create(createLoginDto);
  }

  @Post('authenticate')
  async authenticate(@Body() createLoginDto: CreateLoginDto) {
    const user = await this.loginService.authenticate(
      createLoginDto.username || '',
      createLoginDto.password || '',
    );

    return {
      authenticated: Boolean(user),
      user,
    };
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateLoginDto: UpdateLoginDto) {
    return this.loginService.update(id, updateLoginDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.loginService.remove(id);
  }
}
