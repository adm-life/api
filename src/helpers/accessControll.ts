
import type { Request } from 'express';
import UserRepository from '../modules/users/userRepository.ts';

export default class AccesControll {
  static async validateUser(req: Request & { auth: { userId?: string, id_user?: string } }, niveis: string[] | null = []) { //niveis = ["admin","seller","customer","support"]
    let authData = req.auth;
    if (!authData) return null;
    if (typeof authData === 'string') {
      try {
        authData = JSON.parse(authData);
      } catch (e) {
        return null;
      }
    }
    
    const userId = authData?.userId || authData?.id_user;
    if (!userId) return null;

    const user = await UserRepository.getOneById(userId);
    if (!user) return null;

    if (user.status === 'D') return null;

    if (niveis && niveis.length > 0 && !niveis.includes(user.level)) {
      return null;
    }

    return userId;
  }
}

