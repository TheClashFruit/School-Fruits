import 'dotenv/config';

import express, { NextFunction, Request, Response } from 'express';
import { z, ZodError } from 'zod';

import Logger, { Level } from '@/util/logger';

import version from '@/util/version';
import db from '@/util/database';

const app = express();

const logger = new Logger('fruits::main::app', Level.Debug);
const webLogger = new Logger('fruits::main::req');

const PORT = process.env.PORT || 3000;

app.use((req, res, next) => {
  res.setHeader('X-Powered-By', `Fruits/${version}`);
  next();

  const ip = req.headers['x-forwarded-for'] || req.ip;
  webLogger.info(
    `${ip} "${req.method} ${req.path} HTTP/${req.httpVersion}" ${res.statusCode} ${res.getHeader('Content-Length') ? res.getHeader('Content-Length') : '0'} "${req.get('Referer') ? req.get('Referer') : '-'}" "${req.get('User-Agent')}"`
  );
});

app.use(express.json());

(async () => {
  const startTimestamp = Date.now();

  // List all fruits.
  app.get('/fruits', async (req: Request, res: Response) => {
    const [rows] = await db.execute('SELECT * FROM `fruits`');

    res.json(rows);
  });

  // Get a fruit from id.
  app.get('/fruits/:id', async (req: Request, res: Response) => {
    const { id } = req.params;

    const [rows] = await db.execute('SELECT * FROM `fruits` WHERE id = ?', [id]);
    
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(404).json({
        error: 404,
        message: 'Fruit Not Found'
      });
    }

    res.json(rows[0]);
  });

  // Fruit schema.
  const Fruit = z.object({
    name: z.string().nonempty(),
    color: z.string().nonempty(),
    price: z.number().nonnegative()
  });

  // Create a fruit
  app.post('/fruits', async (req: Request, res: Response) => {
    try {
      const body = Fruit.parse(req.body);

      const [result] = await db.execute(
        'INSERT INTO `fruits` (`name`, `color`, `price`) VALUES (?, ?, ?)',
        [body.name, body.color, body.price]
      );

      const insertId = (result as any).insertId;

      res.status(201).json({
        id: insertId,
        ...body
      });
    } catch (error) {
      if (error instanceof ZodError) {
        const details: Record<string, string> = {};
        error.issues.forEach(issue => {
          const field = issue.path.join('.');
          details[field] = issue.message;
        });
        
        return res.status(400).json({
          error: 400,
          message: 'Validation Error',
          details
        });
      }

      throw error;
    }
  });

  // Modify fruit
  app.put('/fruits/:id', async (req: Request, res: Response) => {
    const { id } = req.params;

    try {
      const body = Fruit.parse(req.body);

      const [result] = await db.execute(
        'UPDATE `fruits` SET `name` = ?, `color` = ?, `price` = ? WHERE `id` = ?',
        [body.name, body.color, body.price, id]
      );

      if ((result as any).affectedRows === 0) {
        return res.status(404).json({
          error: 404,
          message: 'Fruit Not Found'
        });
      }

      res.json({
        id: parseInt(id),
        ...body
      });
    } catch (error) {
      if (error instanceof ZodError) {
        const details: Record<string, string> = {};
        error.issues.forEach(issue => {
          const field = issue.path.join('.');
          details[field] = issue.message;
        });
        
        return res.status(400).json({
          error: 400,
          message: 'Validation Error',
          details
        });
      }

      throw error;
    }
  });

  // Delete fruit
  app.delete('/fruits/:id', async (req: Request, res: Response) => {
    const { id } = req.params;

    const [result] = await db.execute('DELETE FROM `fruits` WHERE `id` = ?', [id]);

    if ((result as any).affectedRows === 0) {
      return res.status(404).json({
        error: 404,
        message: 'Fruit Not Found'
      });
    }

    res.status(204).send();
  });

  // Not found.
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 404,
      message: 'Not Found'
    });
  });

  // Handle unandled errors.
  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    res.status(500).json({
      error: 500,
      message: 'Internal Server Error'
    });

    logger.error(err);
  });

  app.listen(PORT, () => {
    logger.info('○ Port:', PORT);
    logger.info('○ Startup:', Date.now() - startTimestamp, '(ms)');
  });
})().catch((err) => {
  if (!err['errors']) logger.error(err);
  else
    err['errors'].forEach((e: any) => {
      logger.error(e);
    });
});