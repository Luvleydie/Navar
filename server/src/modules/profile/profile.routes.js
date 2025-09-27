const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../auth/user.model');

// Configure multer storage (same dir used by index.js).
// index.js uses path.join(__dirname,'..','uploads') with __dirname=server/src => server/uploads
// From here (__dirname=server/src/modules/profile) we must go up THREE levels to reach server/ then 'uploads'
// (.. -> modules, .. -> src, .. -> src parent (server)) => server, then uploads
// Previous bug: only went up two levels (server/src/uploads) causing files saved where static middleware did NOT serve them => 404
const uploadsRoot = path.join(__dirname, '..', '..', '..', 'uploads');
if (!fs.existsSync(uploadsRoot)) fs.mkdirSync(uploadsRoot, { recursive: true });
console.log('[avatar-upload] Using uploadsRoot (corrected):', uploadsRoot);
// Use a timestamped filename to force cache busting on each upload.
// Example: avatar_<userid>_<ts>.ext
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadsRoot); },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname || '') || '.png';
    const ts = Date.now().toString(36);
    const name = `avatar_${req.user.sub}_${ts}${ext}`;
    cb(null, name);
  }
});
const upload = multer({ storage });

// Upload avatar
router.post('/avatar', upload.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    // Get current user to know previous avatar (after multer already saved new file)
    const user = await User.findById(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const previous = user.avatar;

  const fileUrl = `/uploads/${req.file.filename}`;
  const absolutePath = path.join(uploadsRoot, req.file.filename);
  console.log('[avatar-upload] user:', user._id.toString(), 'file:', req.file.filename, 'previous:', previous, 'abs:', absolutePath);
    user.avatar = fileUrl;
    await user.save();

    // Attempt to delete previous avatar file if it's a local upload and different filename
    if (previous && previous !== fileUrl && previous.startsWith('/uploads/')) {
      try {
        const prevPath = path.join(uploadsRoot, path.basename(previous));
        if (fs.existsSync(prevPath)) fs.unlinkSync(prevPath);
      } catch {/* ignore unlink errors */}
    }

    // Return a sanitized user object (avoid password hash exposure)
  const safeUser = { _id: user._id, id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar, updatedAt: user.updatedAt };
  res.json({ ok: true, user: safeUser, absolutePath });
  } catch (e) { next(e); }
});

module.exports = router;
