// building two way communication

import { useEffect, useRef, useCallback } from "react";
import { useParams } from "react-router-dom";

const Room = () => {
    const { roomId } = useParams();
    const socketRef = useRef<WebSocket | null>(null);
    const pcRef = useRef<RTCPeerConnection | null>(null);
    const localVideoRef = useRef<HTMLVideoElement | null>(null);
    const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        const socket = new WebSocket('ws://localhost:8080');
        socketRef.current = socket;

        socket.onopen = () => {
            console.log(`[CLIENT] WebSocket connection opened. Joining room: ${roomId}`);
            socket.send(JSON.stringify({ type: 'joinRoom', roomId }));
        };

        socket.onmessage = async (event) => {
            const message = JSON.parse(event.data);
            console.log('[CLIENT] Received message:', message);
            let pc = pcRef.current;
            if(message.type === 'createOffer') {
                // handling for the receiver
                // receiver is the one getting createOffer request
                if (pc) return;
                console.log('[CLIENT] Received offer. Creating PeerConnection for receiver.');
                pc = new RTCPeerConnection();
                pcRef.current = pc;
                pc.onicecandidate = (event) => {
                    if (event.candidate && socketRef.current) {
                        console.log('[CLIENT] Sending ICE candidate (from receiver)');
                        socketRef.current.send(JSON.stringify({ type: 'iceCandidate', candidate: event.candidate }));
                    }
                };
                pc.ontrack = (event) => {
                    console.log('[CLIENT] Track received!');
                    if (remoteVideoRef.current) {
                        remoteVideoRef.current.srcObject = event.streams[0];
                    }
                };
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = stream;
                }
                stream.getTracks().forEach(track => pc?.addTrack(track, stream));
                await pc.setRemoteDescription(message.sdp);
                console.log('[CLIENT] Set remote description (offer).');
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                console.log('[CLIENT] Created and set local description (answer). Sending answer...');
                socket.send(JSON.stringify({ type: 'createAnswer', sdp: pc.localDescription }));
            } else if(message.type === 'createAnswer') {
                if (!pc) return;
                console.log('[CLIENT] Received answer. Setting remote description.');
                await pc.setRemoteDescription(message.sdp);
            } else if(message.type === 'iceCandidate') {
                if (!pc) return;
                console.log('[CLIENT] Received ICE candidate. Adding candidate.');
                await pc.addIceCandidate(message.candidate);
            }
        };
        return () => {
            socket.close();
            pcRef.current?.close();
        };
    }, [roomId]);

    // sender clicks on the start call
    const startCall = useCallback(async () => {
        console.log('[CLIENT] Start Call button clicked.');
        const socket = socketRef.current;
        if (!socket || pcRef.current) return;
        const pc = new RTCPeerConnection();
        pcRef.current = pc;

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                console.log('[CLIENT] Sending ICE candidate (from sender)');
                socket?.send(JSON.stringify({ type: 'iceCandidate', candidate: event.candidate }));
            }
        };
        // for sending
        pc.ontrack = (event) => {
            if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = event.streams[0];
            }
        };
        pc.onnegotiationneeded = async () => {
            console.log('[CLIENT] onnegotiationneeded fired. Creating offer...');
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            console.log('[CLIENT] Offer created and set. Sending offer...');
            socket?.send(JSON.stringify({ type: 'createOffer', sdp: pc.localDescription }));
        };

        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
        }
        // for receiving
        stream.getTracks().forEach(track => pc.addTrack(track, stream));
    }, [roomId]);
    return (
        <div>
            <h2>Room: {roomId}</h2>
            <div>
                <h3>My Video</h3>
                <video ref={localVideoRef} autoPlay playsInline muted style={{ width: "300px" }} />
            </div>
            <div>
                <h3>Remote Video</h3>
                <video ref={remoteVideoRef} autoPlay playsInline muted style={{ width: "300px" }} />
            </div>
            <button onClick={startCall}>Start Call</button>
        </div>
    );
}

export default Room;