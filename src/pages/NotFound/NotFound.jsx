import { Link } from 'react-router-dom';

function NotFound() {
  return (
    <main className="container section text-center">
      <h1>Page not found</h1>
      <p className="text-muted">The page you're looking for doesn't exist.</p>
      <Link to="/" className="btn btn-green">Back to giveaways</Link>
    </main>
  );
}

export default NotFound;
