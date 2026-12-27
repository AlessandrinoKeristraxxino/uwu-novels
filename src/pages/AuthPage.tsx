// AuthPage.tsx

import { useState, type FC, type FormEvent, type InputHTMLAttributes } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
}

export const GoogleInput: FC<InputProps> = ({
  label, 
  id, 
  className = '', 
  ...props 
}) => {
  return (
    <div className={`input-group ${className}`}>
      <input
        id={id}
        className="input"
        placeholder=" " 
        {...props}
      />
      <label htmlFor={id} className="label">
        {label}
      </label>
    </div>
  );
};

export default function AuthPage() {
  const [isLoginFormSelected, setIsLoginFormSelected] = useState(true);
  const [error, setError] = useState("");
  const { isLoggedIn, login, logout } = useAuth();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");

    if (new TextEncoder().encode(password).length > 72) {
      setError("La password non puo superare 72 byte.");
      return;
    }

    login();
  };

  return (
    <section className="auth-page">
      {isLoggedIn ? (
        <div className="auth-box auth-success">
          <h1>Accesso effettuato</h1>
          <p>Benvenuto su UwU Novels.</p>
          <p>
            <Link to="/editor">Open the story editor</Link>
          </p>
          <button type="button" className="auth-submit" onClick={logout}>
            Esci
          </button>
        </div>
      ) : (
        <div className="auth-box">
          <div className="auth-tabs" aria-label="Modalita di accesso">
            <button
              type="button"
              className={isLoginFormSelected ? "active" : ""}
              onClick={() => {
                setIsLoginFormSelected(true);
                setError("");
              }}
            >
              Accedi
            </button>
            <button
              type="button"
              className={!isLoginFormSelected ? "active" : ""}
              onClick={() => {
                setIsLoginFormSelected(false);
                setError("");
              }}
            >
              Registrati
            </button>
          </div>

          <h1>{isLoginFormSelected ? "Accedi" : "Crea un account"}</h1>
          <form className="auth-form" onSubmit={handleSubmit}>
            {!isLoginFormSelected && (
              <GoogleInput
                label="Nome"
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
              />
            )}
            <GoogleInput
              label="Email"
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
            <GoogleInput
              label="Password"
              id="password"
              name="password"
              type="password"
              autoComplete={isLoginFormSelected ? "current-password" : "new-password"}
              required
              onChange={() => setError("")}
            />
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="auth-submit">
              {isLoginFormSelected ? "Accedi" : "Registrati"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}