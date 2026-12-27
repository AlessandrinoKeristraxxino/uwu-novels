// pages/Home.tsx

import '../index.css';
import { useNavigate } from 'react-router-dom';

export default function Home() {
  const navigate = useNavigate();

  return (
    <>
      <div className="hero">
        <div className="hero-content">
          <h1 className="title">UwU Novels: </h1>

          <h2>
            Create your visual novel <b>online</b> <br /> 
            for web, windows, iOS, Linux and <b>mobile</b>
          </h2>

          <div className="buttons">
            <button onClick={() => navigate('/auth')} className="login-btn">
              Start Now
            </button>
            <button onClick={() => navigate('/auth')} className="register-btn">
              You don't have an account? Create one 
            </button>
            <button onClick={() => navigate('/editor')} className="editor-btn">
              Open editor
            </button>
          </div>
        </div>
      </div>
    </>
  )
}