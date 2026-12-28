import { Link } from "@tanstack/react-router";

export function Actions({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <Link to="/create" className="btn btn-pot on-ground">
        Start a circle
      </Link>
      <Link to="/join" className="btn btn-line">
        I have an invite link
      </Link>
    </div>
  );
}
