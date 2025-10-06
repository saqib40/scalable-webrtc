import { useState } from "react";
import { Link } from "react-router-dom";

const Home = () => {
    const [roomId, setRoomId] = useState('');
    return (
        <div>
            <h1>WebRTC Rooms</h1>
            <input 
                type="text" 
                placeholder="Enter Room ID" 
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)} 
            />
            <Link to={`/room/${roomId}`}>
                <button disabled={!roomId}>Join Room</button>
            </Link>
        </div>
    );
}

export default Home;