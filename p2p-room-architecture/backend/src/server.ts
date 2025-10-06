// a very basic implementation
// of in memory cache, a very bad implementation indeed
// good implementation involves singleton pattern
// also
// in-memory can't be scaled horizontally
// need some distributed caching for that
// redis is a good option for that

import { WebSocketServer } from "ws";
import type {WebSocket} from "ws";

interface Room {
    sender: WebSocket | null;
    receiver: WebSocket | null;
}

const rooms: Record<string, Room> = {}; // structure => rooms = { "room-123id": { sender: senderSocket, receiver: receiverSocket } }

interface CustomWebSocket extends WebSocket {
    roomId?: string;
}

const wss = new WebSocketServer({ port: 8080 });


wss.on('connection', (ws: CustomWebSocket) => {
    let currentRoomId: string | null = null;
    let userRole: 'sender' | 'receiver' | null = null;

    ws.on('message', (message) => {
        const data = JSON.parse(message.toString('utf8'));
        console.log(`[SERVER] Received message: ${data.type} in room ${currentRoomId || data.roomId}`);
        switch (data.type) {
            case 'joinRoom':
                currentRoomId = data.roomId;
                if (typeof currentRoomId !== 'string') {
                    return;
                }
                ws.roomId = currentRoomId; // Attach roomId to ws for easy access
                if (!rooms[currentRoomId]) {
                    rooms[currentRoomId] = { sender: null, receiver: null };
                }
                const room = rooms[currentRoomId];
                if (!room.sender) {
                    room.sender = ws;
                    userRole = 'sender';
                    console.log(`[SERVER] User joined room ${currentRoomId} as SENDER.`);
                } else if (!room.receiver) {
                    room.receiver = ws;
                    userRole = 'receiver';
                    console.log(`[SERVER] User joined room ${currentRoomId} as RECEIVER.`);
                } else {
                    // Room is full
                    ws.send(JSON.stringify({ type: 'error', message: 'Room is full' }));
                    ws.close();
                }
                break;
            // just relay things
            case 'createOffer':
            case 'createAnswer':
            case 'iceCandidate':
                if (currentRoomId) {
                    const currentRoom = rooms[currentRoomId];
                    if (currentRoom) {
                        const target = userRole === 'sender' ? currentRoom.receiver : currentRoom.sender;
                        if (target) {
                            console.log(`[SERVER] Relaying '${data.type}' from ${userRole} to other user.`);
                            target.send(message.toString());
                        } else {
                            console.log(`[SERVER] No target to relay message to in room ${currentRoomId}.`);
                        }
                    }
                }
                break;
        }
    })
    ws.on('close', () => {
        console.log(`Client disconnected from room ${currentRoomId}.`);
        if (currentRoomId && rooms[currentRoomId]) {
            const room = rooms[currentRoomId];
            if (room.sender === ws) room.sender = null;
            if (room.receiver === ws) room.receiver = null;
            if (!room.sender && !room.receiver) delete rooms[currentRoomId];
        }
    })
});

console.log('Signaling server started on ws://localhost:8080');