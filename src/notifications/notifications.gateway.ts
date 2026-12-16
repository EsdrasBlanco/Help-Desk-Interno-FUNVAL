import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

@WebSocketGateway({
  namespace: 'notifications',
  cors: { origin: '*' },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    const rawUserId =
      client.handshake.auth?.userId ?? client.handshake.query?.userId;
    const userId = Number(rawUserId);

    if (!Number.isInteger(userId) || userId <= 0) {
      this.logger.warn(`Cliente ${client.id} conectado sin userId válido`);
      return;
    }

    const room = `user:${userId}`;
    void client.join(room);
    this.logger.log(`Cliente ${client.id} unido a la sala ${room}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Cliente ${client.id} desconectado`);
  }

  emitToUser(userId: number, event: string, payload: unknown) {
    this.server.to(`user:${userId}`).emit(event, payload);
  }
}
