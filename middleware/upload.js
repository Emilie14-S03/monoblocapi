import multer from "multer"
import path from "node:path"

const mimetypes = ["image/jpeg", "image/png", "image/webp"];

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "./public/uploads");
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();
        const uniqueName = Date.now() + "-" + Math.round(Math.random() * 1e9) + ext;
        cb(null, uniqueName);
    },
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 2 * 1024 * 1024
    },
    fileFilter: function (req, file, cb) {
        if (mimetypes.includes(file.mimetype)) {
            return cb(null, true);
        }
        cb(new Error("Avatar invalide : utilisez une image JPG, PNG ou WebP de moins de 2 Mo."));
    }
});
export default upload
