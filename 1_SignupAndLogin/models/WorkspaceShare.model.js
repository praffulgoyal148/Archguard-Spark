const mongoose = require('mongoose');

const workspaceShareSchema = new mongoose.Schema({
    workspaceId: {
        type: String,
        required: true,
        unique: true
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    inviteTokenHash: {
        type: String,
        default: null,
        index: true
    },
    project: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    }
}, { timestamps: true });

module.exports = mongoose.models.WorkspaceShare
    || mongoose.model('WorkspaceShare', workspaceShareSchema);
