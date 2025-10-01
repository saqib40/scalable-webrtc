import { useEffect, useRef } from "react";

export const Receiver = () => {
    const socketRef = useRef<WebSocket | null>(null);
    const pcRef = useRef<RTCPeerConnection | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        const socket = new WebSocket('ws://localhost:8080');
        socketRef.current = socket;
        socket.onopen = () => {
            socket.send(JSON.stringify({
                type: `receiver`
            }));
            console.log("ws is opening");
        }
        socket.onmessage = async(event) => {
            const message = JSON.parse(event.data);
            console.log("reveiving the msg");
            if(message.type === 'createOffer') {
                console.log("creating the off");
                // creating new peer connection when an offer is received
                const pc = new RTCPeerConnection();
                pcRef.current = pc;
                // When a track is received, add it to the video element
                pc.ontrack = (event) => {
                    if (videoRef.current) {
                        console.log("Track received!", event.streams[0]);
                        videoRef.current.srcObject = event.streams[0];
                    }
                };
                // forward ice candidates to sender
                pc.onicecandidate = (event) => {
                    if (event.candidate) {
                        socket.send(JSON.stringify({
                            type: 'iceCandidate',
                            candidate: event.candidate
                        }));
                    }
                };
                // set remote desc (offer), create ans and send it
                await pc.setRemoteDescription(message.sdp);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.send(JSON.stringify({
                    type: 'createAnswer',
                    sdp: answer
                }));
            } else if (message.type === 'iceCandidate') {
                await pcRef.current?.addIceCandidate(message.candidate);
            }
        }
        // cleanup to close connections when component unmounts
        return () => {
            socket.close();
            pcRef.current?.close();
        };
    }, []);
    return (
        <div>
            <h2>Receiver</h2>
            <video ref={videoRef} autoPlay playsInline muted style={{ width: "300px" }}/>
        </div>
    )
}