import styles from "./LayoutTitle.module.css";
import type { ReactNode } from "react";

interface LayoutTitleProps {
  title: string;
  icon?: string;
  background?: "default" | "elevated";
  children?: ReactNode;
}

const LayoutTitle = ({ title, icon, background = "default", children }: LayoutTitleProps) => {
  return (
    <div className={background === "elevated" ? `${styles.header} ${styles.headerElevated}` : styles.header}>
      <div className={styles.headerTitle}>
        {icon && <span className={styles.headerIcon} style={{ maskImage: `url("${icon}")` }} />}
        <h5 className={styles.headerTitleText}>{title}</h5>
      </div>
      {children}
    </div>
  );
};

export default LayoutTitle;