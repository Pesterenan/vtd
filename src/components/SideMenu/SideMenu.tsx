import styles from "./SideMenu.module.css";
import Layout from "../Layout/Layout";

interface SideMenuProps {
  children: React.ReactNode;
}

const SideMenu = ({ children }: SideMenuProps) => {
  return (
    <Layout
      variant="modal"
      body={
        <div className={styles.sideMenu}>
          {children}
        </div>
      }
    />
  );
}

export default SideMenu;