import UserModel from "./user.model";

export class UserRepository {
  findById(id: string) {
    return UserModel.findById(id);
  }
}
