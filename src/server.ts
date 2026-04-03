import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';

// 跨平台环境变量处理
const dev = process.env.COZE_PROJECT_ENV !== 'PROD';
const hostname = process.env.HOSTNAME || 'localhost';
const port = parseInt(process.env.PORT || process.env.DEPLOY_RUN_PORT || '5000', 10);

// Create Next.js app
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('Internal server error');
    }
  });
  
  server.once('error', (err: NodeJS.ErrnoException) => {
    console.error(err);
    // Windows上端口被占用的错误码
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Please close the other application or use a different port.`);
    }
    process.exit(1);
  });
  
  server.listen(port, () => {
    console.log(
      `> Server listening at http://${hostname}:${port} as ${
        dev ? 'development' : process.env.COZE_PROJECT_ENV
      }`,
    );
  });
}).catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
