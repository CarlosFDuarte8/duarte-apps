import { VolleyLoader } from "./spinner";
import "./activity.css";
export function VolleyRouteLoading() {
  return (
    <div className="volley-route-loading">
      <VolleyLoader message="Carregando página" />
    </div>
  );
}
