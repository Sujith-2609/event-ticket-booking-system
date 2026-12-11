import { startServer } from './http.ts';
const port = Number(process.env.PORT || 3001);
const { server, db } = startServer(process.env.DB_PATH || 'data/boxoffice.sqlite', port, process.env.HOST);
server.on('listening', () => console.log('Box Office listening on port ' + port));
function stop() {
  server.close(() => { db.close(); process.exit(0); });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
