import { useEffect, useRef, useCallback } from "react";

export const Sender = () => {
    const socketRef = useRef<WebSocket | null>(null);
    const pcRef = useRef<RTCPeerConnection | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        const socket = new WebSocket('ws://localhost:8080');
        socketRef.current = socket;

        socket.onopen = () => {
            socket.send(JSON.stringify({ type: 'sender' }));
            console.log("ws is opening");
        };

        socket.onmessage = async (event) => {
            console.log("sending the msg");
            const message = JSON.parse(event.data);
            if (message.type === 'createAnswer') {
                console.log("creating the ans");
                await pcRef.current?.setRemoteDescription(message.sdp);
            } else if (message.type === 'iceCandidate') {
                console.log("sending the ice");
                await pcRef.current?.addIceCandidate(message.candidate);
            }
        };
        // when the component unmounts
        return () => {
            socket.close();
            pcRef.current?.close();
        };
    }, []);

    const getCameraStreamAndSend = useCallback((pc: RTCPeerConnection) => {
        navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
            // Display the stream in the video element from our JSX
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            // Add tracks to the peer connection
            stream.getTracks().forEach((track) => {
                pc.addTrack(track, stream);
            });
        });
    }, []);
    
    // useCallback memoizes the function so it isn't recreated on every render
    const initiateConn = useCallback(async () => {
        const socket = socketRef.current;
        if (!socket) {
            alert("Socket not found");
            return;
        }
        const pc = new RTCPeerConnection();
        pcRef.current = pc;

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                socket.send(JSON.stringify({
                    type: 'iceCandidate',
                    candidate: event.candidate
                }));
            }
        };

        pc.onnegotiationneeded = async () => {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.send(JSON.stringify({
                type: 'createOffer',
                sdp: pc.localDescription
            }));
        };

        getCameraStreamAndSend(pc);

    }, [getCameraStreamAndSend]);

    return (
        <div>
            <h2>Sender</h2>
            <video ref={videoRef} autoPlay playsInline muted style={{ width: "300px" }} />
            <br />
            <button onClick={initiateConn}>Send data</button>
        </div>
    );
};