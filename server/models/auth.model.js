import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please fill a valid email address',
      ],
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    phoneNo: {
      type: String,
      required: true,
      match: [/^\d{10,15}$/, 'Phone number must be 10-15 digits long'],
    },
    dateOfBirth: {
      type: Date,
      required: true,
    },
    profession: {
      type: String,
      required: true,
    },
    // Password reset: only a SHA-256 hash of the emailed token is stored, so a
    // database leak can't be used to reset anyone's password.
    passwordResetToken: {
      type: String,
      select: false,
      index: true,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    passwordResetRequestedAt: {
      type: Date,
      select: false,
    },
    // Any JWT issued before this moment is rejected (signs out all devices).
    passwordChangedAt: {
      type: Date,
      select: false,
    },
  },
  { timestamps: true }
);

const User = mongoose.model('User', UserSchema);

export default User;
