const mongoose = require('mongoose');
const { Schema } = mongoose;
const bcrypt = require('bcrypt');

let userSchema = new Schema({
    username: {
        type: String,
        required: true,
        lowercase: true
    },
    name: {
        type: String,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    email: {
        type: String,
        lowercase: true,
        trim: true
    },
    accessToken: {
        type: String
    },
    profileImage: String,
    googleid:{
        type: String,
        // Local accounts have no Google ID. Sparse prevents them colliding
        // while preserving uniqueness for Google accounts.
        unique: true,
        sparse: true
    },
    activeProject: {
        context: mongoose.Schema.Types.Mixed,
        graph: mongoose.Schema.Types.Mixed
    },
    projects: {
        type: [mongoose.Schema.Types.Mixed],
        default: []
    },
    reviews: {
        type: [mongoose.Schema.Types.Mixed],
        default: []
    }
})

// Just before we are about to save our data in db, we can make changes
userSchema.pre('save', function () {
    const hash = bcrypt.hashSync(this.password, 10);
    this.password = hash;
});

module.exports = mongoose.model('User', userSchema);
