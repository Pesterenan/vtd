import styles from "./Layout.module.css";
import { useState } from "react";
import type { ReactNode, UIEvent } from "react";

interface LayoutProps {
  variant?: "page" | "modal";
  header?: ReactNode;
  body?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}

const Layout = ({ variant = "page", header, body, footer, children }: LayoutProps) => {
  const [isScrolled, setScrolled] = useState(false);
  const content = body ?? children;

  const handleScroll = (event: UIEvent<HTMLElement>) => {
    setScrolled(event.currentTarget.scrollTop > 0);
  };

  return (
    <div
      className={variant === "modal" ? `${styles.container} ${styles.modal}` : styles.container}
    >
      {header && (
        <header className={styles.header} data-scrolled={isScrolled ? "true" : "false"}>
          {header}
        </header>
      )}
      {content && (
        <section className={styles.body} onScroll={handleScroll}>
          {content}
        </section>
      )}
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </div>
  );
};

export default Layout;