import UserModel from "../user/user.model";

export class AuthRepository {
  findUserByEmail(email: string) {
    return UserModel.findOne({ email: email.toLowerCase(), isDeleted: false });
  }
}
