import { Controller, Get, Patch, UseGuards, ParseUUIDPipe, Body, Query, Param, ForbiddenException } from "@nestjs/common"; import { AdminUsersService } from "./admin-users.service.js"; import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js"; import { PermissionsGuard } from "../common/guards/permissions.guard.js"; import { RequirePermissions } from "../common/decorators/require-permissions.decorator.js"; import { CurrentUser } from "../common/decorators/current-user.decorator.js"; import type { AuthenticatedUser } from "../common/decorators/current-user.decorator.js"; import { PaginationQueryDto } from "../common/pagination/pagination-query.dto.js"; import { UpdateUserStatusDto } from "./dto/update-user-status.dto.js"; import { UpdateUserRoleDto } from "./dto/update-user-role.dto.js"; import {
  ApiTags,
  ApiBearerAuth,
  ApiOkResponse,
  ApiExtraModels,
  getSchemaPath,
} from "@nestjs/swagger";
import { UserResponseDto } from "./dto/user-response.dto.js"; @ApiTags("Admin - Users") @ApiBearerAuth() @ApiExtraModels(UserResponseDto) @Controller("admin/users") @UseGuards(JwtAuthGuard, PermissionsGuard) export class AdminUsersController { constructor(private readonly adminUsersService: AdminUsersService) {} @Get() @RequirePermissions("users.read")
 @ApiOkResponse({
   description: "Paginated list of users",
   schema: {
     type: "object",
     properties: {
       items: { type: "array", items: { $ref: getSchemaPath(UserResponseDto) } },
       total: { type: "number", example: 25 },
       page: { type: "number", example: 1 },
       limit: { type: "number", example: 20 },
     },
   },
 }) async findAll(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthenticatedUser) { return this.adminUsersService.findAll(query); } @Get(":id") @RequirePermissions("users.read") @ApiOkResponse({ type: UserResponseDto, description: "User details returned" }) async findOne(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) { return this.adminUsersService.findOne(id); } @Patch(":id/status") @RequirePermissions("users.update") @ApiOkResponse({ type: UserResponseDto, description: "User status updated" }) async updateStatus(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateUserStatusDto, @CurrentUser() user: AuthenticatedUser) { return this.adminUsersService.updateStatus(id, dto.isActive, user.id); } @Patch(":id/role") @RequirePermissions("users.update") @ApiOkResponse({ type: UserResponseDto, description: "User role updated" }) async updateRole(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateUserRoleDto, @CurrentUser() user: AuthenticatedUser) { return this.adminUsersService.updateRole(id, dto.role, user.id); } }
