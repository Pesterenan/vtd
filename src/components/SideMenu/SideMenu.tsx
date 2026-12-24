import styles from "./SideMenu.module.css";
import Layout from "../Layout/Layout";

interface SideMenuProps {
  children: React.ReactNode;
}

const SideMenu = ({ children }: SideMenuProps) => {
  return (
    <div className={styles.sideColumn}>
      <Layout
        variant="modal"
        body={
          <div className={styles.sideMenu}>
            {children}
          </div>
        }
      />
    </div>
  );
}

export default SideMenu;