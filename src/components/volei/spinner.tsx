import Image from "next/image";
import logo from "@/assets/logos/privaty-spinner.webp";
import styles from "./spinner.module.css";

type SpinnerSize = "default" | "small" | "icon";

/** Decorative graphic; the containing status supplies the accessible message. */
export function VolleySpinner({ size = "default" }: { size?: SpinnerSize }) {
  return (
    <span className={styles.spinner} data-size={size} aria-hidden="true">
      <span className={styles.track} />
      <Image
        className={styles.logo}
        src={logo}
        alt=""
        sizes={size === "default" ? "124px" : size === "small" ? "56px" : "31px"}
        loading="eager"
        unoptimized
      />
    </span>
  );
}

export function VolleyLoader({
  message = "Carregando",
  size = "default",
}: {
  message?: string;
  size?: Exclude<SpinnerSize, "icon">;
}) {
  return (
    <div className={styles.loader} role="status" aria-live="polite" aria-busy="true">
      <VolleySpinner size={size} />
      <span className={styles.message}>
        {message}
        <span className={styles.dots} aria-hidden="true" />
      </span>
    </div>
  );
}
