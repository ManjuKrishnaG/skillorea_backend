import winston from 'winston';
import 'winston-daily-rotate-file';
import fs from 'fs';
import path from 'path';

// Define log directory
const logDirectory = path.join(process.cwd(), 'logs', 'study-smart');

// Ensure log directory exists at runtime
if (!fs.existsSync(logDirectory)) {
  fs.mkdirSync(logDirectory, { recursive: true });
}

const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss',
  }),
  winston.format.align(),
  winston.format.printf((info) => `${info.timestamp} ${info.level}:${info.message}`),
);

winston.loggers.add('logger', {
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        logFormat
      ),
    }),
    new winston.transports.DailyRotateFile({
      filename: path.join(logDirectory, 'study-smart-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      format: logFormat,
    }),
  ],
});

export const LOG = winston.loggers.get('logger');
