import Layout from "../Layout/Layout";
import { useAlerts } from "src/hooks/useAlerts";
import styles from "./Alerts.module.css";
import LayoutTitle from "../LayoutTitle/LayoutTitle";

const AlertContainer = () => {
  const { alerts } = useAlerts();

  if (alerts.length === 0) return null;

  return (
    <div id="alerts-container" className={styles.container}>
      {alerts.map((alert) => (
        <Layout
          key={alert.id}
          variant="modal"
          header={<LayoutTitle background="elevated" title={alert.title || 'Alerta'} />}
          body={<p className={styles.message}>{alert.message}</p>}
        />
      ))}
    </div>
  );
};

export default AlertContainer;
