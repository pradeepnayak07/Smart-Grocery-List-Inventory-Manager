
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import { AddHouseholdMemberDto } from './dto/add-household-member.dto';
import { HouseholdRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';

@Injectable()
export class HouseholdsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Get all households belonging to the logged-in user
  async findAll(userId: string) {
    return this.prisma.household.findMany({
      where: {
        members: {
          some: {
            userId,
          },
        },
      },
      include: {
        _count: {
          select: {
            members: true,
            inventoryItems: true,
            groceryLists: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // Get one household by ID
  async findOne(userId: string, householdId: string) {
    const household = await this.prisma.household.findUnique({
      where: {
        id: householdId,
      },
      include: {
        members: {
          select: {
            userId: true,
            role: true,
            joinedAt: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            members: true,
            inventoryItems: true,
            groceryLists: true,
          },
        },
      },
    });

    if (!household) {
      throw new NotFoundException('Household not found');
    }

    const isMember = household.members.some(
      (member) => member.userId === userId,
    );

    if (!isMember) {
      throw new ForbiddenException(
        'You are not a member of this household',
      );
    }

    return household;
  }

  // Update household name (OWNER or ADMIN only)
  async update(
    userId: string,
    householdId: string,
    updateHouseholdDto: UpdateHouseholdDto,
  ) {
    const membership = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId,
          userId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of this household',
      );
    }

    if (
      membership.role !== HouseholdRole.OWNER &&
      membership.role !== HouseholdRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only household OWNER or ADMIN can update household details',
      );
    }

    return this.prisma.household.update({
      where: {
        id: householdId,
      },
      data: {
        ...(updateHouseholdDto.name !== undefined && {
          name: updateHouseholdDto.name.trim(),
        }),
      },
    });
  }

  // Create a new household
  async create(
    userId: string,
    createHouseholdDto: CreateHouseholdDto,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const household = await tx.household.create({
        data: {
          name: createHouseholdDto.name.trim(),
          createdById: userId,
        },
      });

      await tx.householdMember.create({
        data: {
          householdId: household.id,
          userId,
          role: HouseholdRole.OWNER,
        },
      });

      return {
        message: 'Household created successfully',
        household,
        membership: {
          userId,
          role: HouseholdRole.OWNER,
        },
      };
    });
  }

  // Add a registered user to a household
  async addMember(
    userId: string,
    householdId: string,
    addMemberDto: AddHouseholdMemberDto,
  ) {
    const requester = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId,
          userId,
        },
      },
    });

    if (!requester) {
      throw new ForbiddenException(
        'You are not a member of this household',
      );
    }

    if (
      requester.role !== HouseholdRole.OWNER &&
      requester.role !== HouseholdRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only OWNER or ADMIN can add household members',
      );
    }

    const requestedRole =
      addMemberDto.role ?? HouseholdRole.MEMBER;

    if (
      requester.role === HouseholdRole.ADMIN &&
      requestedRole !== HouseholdRole.MEMBER
    ) {
      throw new ForbiddenException(
        'ADMIN can only add MEMBER users',
      );
    }

    const email = addMemberDto.email.trim().toLowerCase();

    const newUser = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!newUser) {
      throw new NotFoundException(
        'No registered user found with this email',
      );
    }

    const existingMembership =
      await this.prisma.householdMember.findUnique({
        where: {
          householdId_userId: {
            householdId,
            userId: newUser.id,
          },
        },
      });

    if (existingMembership) {
      throw new ConflictException(
        'This user is already a member of the household',
      );
    }

    const membership = await this.prisma.householdMember.create({
      data: {
        householdId,
        userId: newUser.id,
        role: requestedRole,
      },
      select: {
        id: true,
        householdId: true,
        userId: true,
        role: true,
        joinedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return {
      message: 'Household member added successfully',
      membership,
    };
  }

  // Remove a member from a household
  async removeMember(
    userId: string,
    householdId: string,
    memberUserId: string,
  ) {
    const household = await this.prisma.household.findUnique({
      where: {
        id: householdId,
      },
      select: {
        id: true,
      },
    });

    if (!household) {
      throw new NotFoundException('Household not found');
    }

    const requester = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId,
          userId,
        },
      },
    });

    if (!requester) {
      throw new ForbiddenException(
        'You are not a member of this household',
      );
    }

    if (
      requester.role !== HouseholdRole.OWNER &&
      requester.role !== HouseholdRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only OWNER or ADMIN can remove household members',
      );
    }

    const targetMember = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId,
          userId: memberUserId,
        },
      },
    });

    if (!targetMember) {
      throw new NotFoundException(
        'Household member not found',
      );
    }

    // OWNER cannot be removed, including by themselves
    if (targetMember.role === HouseholdRole.OWNER) {
      throw new ForbiddenException(
        'The household OWNER cannot be removed',
      );
    }

    // ADMIN can remove MEMBER only
    if (
      requester.role === HouseholdRole.ADMIN &&
      targetMember.role !== HouseholdRole.MEMBER
    ) {
      throw new ForbiddenException(
        'ADMIN can only remove MEMBER users',
      );
    }

    await this.prisma.householdMember.delete({
      where: {
        householdId_userId: {
          householdId,
          userId: memberUserId,
        },
      },
    });

    return {
      message: 'Household member removed successfully',
      removedUserId: memberUserId,
    };
  }
}
