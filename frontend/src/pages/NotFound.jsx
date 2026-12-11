import {Link} from "react-router-dom";

function NotFound() {
  return (
    <main className="market-wrap discovery-page">
      <h1>Page not found</h1>
      <p>The link may have moved or the listing may be unavailable.</p>
      <Link className="btn primary-action" to="/discover">Browse marketplace</Link>
    </main>
  );
}

export default NotFound;
