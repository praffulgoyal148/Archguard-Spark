const {default:mongoose} = require('mongoose');
//const {randomUUID} = require('crypto');
const bcrypt = require('bcrypt');
const saltRounds = 10;


const userSchema = new mongoose.Schema({
     username: {
        type: String,
        required: true
     },
     password: {
        type: String,
        required: true
     },
     profileImage: String,
     role: {
        type: String,
        default: 'user'
     },
     email: {
        type: String,
        required: true
     },
     address: {
        type: String,
     }
})
// for encrypting password we use bcrypt library and we use pre save hook to encrypt the password before saving it to the database
userSchema.pre('save', function() {
     const hash = bcrypt.hashSync(this.password, saltRounds);
     this.password = hash;
})

module.exports = new mongoose.model('Users', userSchema);
