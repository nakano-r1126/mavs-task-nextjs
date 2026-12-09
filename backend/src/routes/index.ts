import express from 'express';
import authRouter from './auth/auth.router.js';
import usersRouter from './users/users.router.js';
import articlesRouter from './articles/articles.router.js';
import sectionsRouter from './sections/sections.router.js';
import youtubeRouter from './youtube/youtube.router.js';
import imagesRouter from './images/images.router.js';
import commentsRouter from './comments/comments.router.js';
const router = express.Router();

// ルーティング設定
router.use('/auth', authRouter);
router.use('/users', usersRouter);
// コメント（/articles/:id/comments）は、メモの API と同じ /articles の下。どちらの URL も重ならない
router.use('/articles', commentsRouter);
router.use('/articles', articlesRouter);
router.use('/sections', sectionsRouter);
router.use('/youtube', youtubeRouter);
router.use('/images', imagesRouter);

export default router;
