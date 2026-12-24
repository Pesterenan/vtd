import { useCallback, useEffect, useRef, useState } from "react";
import { useEventBus } from "src/hooks/useEventBus";
import { useLayerDrag } from "src/hooks/useLayerDrag";
import type { Layer } from "../types";
import type {
  AddElementPayload,
  ElementIdPayload,
  ReorganizeLayersPayload,
  SelectElementsByIdPayload,
  SelectionChangedPayload,
} from "src/utils/eventBus";
import { ImageElement } from "../elements/imageElement";
import styles from "./LayersMenu.module.css";
import Layout from "../Layout/Layout";
import LayoutTitle from "../LayoutTitle/LayoutTitle";

import GroupIcon from "src/assets/icons/group.svg";
import TrashIcon from "src/assets/icons/trash.svg";
import type { HoverTarget } from "./components/LayerItem";
import { renderLayer } from "./components/LayerItem";

interface ContextMenuState {
  layer: Layer;
  x: number;
  y: number;
  canCrop: boolean;
}

function removeLayerById(
  layers: Layer[],
  id: number,
  removed?: (layer: Layer) => void,
): Layer[] {
  const result: Layer[] = [];
  for (const layer of layers) {
    if (layer.id === id) {
      removed?.(layer);
    } else {
      result.push({
        ...layer,
        children: layer.children
          ? removeLayerById(layer.children, id, removed)
          : undefined,
      });
    }
  }
  return result;
}

function getAllChildIds(layer: Layer): number[] {
  if (!layer.children || layer.children.length === 0) {
    return [layer.id];
  }
  const ids: number[] = [];
  for (const child of layer.children) {
    ids.push(...getAllChildIds(child));
  }
  return ids;
}

function getLayerById(layers: Layer[], id: number): Layer | undefined {
  for (const layer of layers) {
    if (layer.id === id) return layer;
    if (layer.children) {
      const found = getLayerById(layer.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

function isDescendantOf(
  layers: Layer[],
  ancestorId: number,
  targetId: number,
): boolean {
  const ancestor = getLayerById(layers, ancestorId);
  if (!ancestor || !ancestor.children) return false;
  return getLayerById(ancestor.children, targetId) !== undefined;
}

function moveLayerToEnd(layers: Layer[], draggedId: number): Layer[] {
  let dragged: Layer | undefined;
  const without = removeLayerById(layers, draggedId, (l) => {
    dragged = l;
  });
  if (!dragged) return layers;
  return [...without, dragged];
}

function insertLayerNearTarget(
  layers: Layer[],
  targetId: number,
  dragged: Layer,
  position: "before" | "after" = "before",
): Layer[] | null {
  // The layers list is rendered with `flex-direction: column-reverse`, so the
  // array is ordered back-to-front while `position` is computed from screen
  // coordinates (upper half = "before"). Inserting therefore needs the array
  // index inverted: visually above the target means the next array index.
  for (let i = 0; i < layers.length; i++) {
    const current = layers[i];
    if (current?.id === targetId) {
      const result = [...layers];
      result.splice(position === "before" ? i + 1 : i, 0, dragged);
      return result;
    }
    const childLayers = current?.children;
    if (childLayers && childLayers.length > 0) {
      const result = insertLayerNearTarget(
        childLayers,
        targetId,
        dragged,
        position,
      );
      if (result) {
        const newLayers = [...layers];
        newLayers[i] = { ...newLayers[i], children: result };
        return newLayers;
      }
    }
  }
  return null;
}

function getAllGroupIds(layers: Layer[]): number[] {
  const ids: number[] = [];
  for (const layer of layers) {
    if (layer.children !== undefined) {
      ids.push(layer.id);
      ids.push(...getAllGroupIds(layer.children ?? []));
    }
  }
  return ids;
}

const LayersMenu = () => {
  const { on, emit, request } = useEventBus();
  const { draggedId, handleDragStart, handleDragOver, resetDrag } = useLayerDrag();
  const [layers, setLayers] = useState<Layer[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [disabled, setDisabled] = useState(true);
  const [collapsedIds, setCollapsedIds] = useState<Set<number>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [hoverTarget, setHoverTarget] = useState<HoverTarget | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const dropPositionRef = useRef<"before" | "after">("before");
  const seenGroupIds = useRef<Set<number>>(new Set());

  const getDragStart =
    (id: number) => (e: React.DragEvent<HTMLLIElement>) => {
      handleDragStart(id)(e);
      setDraggingId(id);
    };

  const endDrag = useCallback(() => {
    resetDrag();
    setDraggingId(null);
    setHoverTarget(null);
  }, [resetDrag]);

  const handleItemDragOver = (targetId: number) => (e: React.DragEvent) => {
    // Nested group children bubble up to their group; keep the innermost item
    // as the drop target.
    e.stopPropagation();
    handleDragOver(e);

    const isGroupTarget =
      getLayerById(layers, targetId)?.children !== undefined;
    if (isGroupTarget) {
      setHoverTarget((prev) =>
        prev?.targetId === targetId && prev.position === "inside"
          ? prev
          : { targetId, position: "inside" },
      );
      return;
    }

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = e.clientY - rect.top;
    const position: "before" | "after" = y < rect.height / 2 ? "before" : "after";
    dropPositionRef.current = position;
    setHoverTarget((prev) =>
      prev?.targetId === targetId && prev.position === position
        ? prev
        : { targetId, position },
    );
  };

  const handleItemDragLeave = (targetId: number) => () => {
    setHoverTarget((prev) => (prev?.targetId === targetId ? null : prev));
  };

  const handleOnDrop = (event: React.DragEvent<HTMLLIElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setHoverTarget(null);

    const targetId = Number(event.currentTarget.dataset.id);
    const currentDraggedId = draggedId.current;
    if (
      currentDraggedId === null ||
      isNaN(targetId) ||
      targetId === currentDraggedId
    )
      return;
    endDrag();

    setLayers((prev) => {
      if (isDescendantOf(prev, currentDraggedId, targetId)) return prev;

      let dragged: Layer | undefined;
      const without = removeLayerById(prev, currentDraggedId, (l) => {
        dragged = l;
      });
      if (!dragged) return prev;
      const draggedLayer: Layer = dragged;

      const targetLayer = getLayerById(without, targetId);
      if (targetLayer?.children !== undefined) {
        const addToGroup = (layers: Layer[]): Layer[] =>
          layers.map((l) => {
            if (l.id === targetId)
              return { ...l, children: [...(l.children ?? []), draggedLayer] };
            if (l.children) return { ...l, children: addToGroup(l.children) };
            return l;
          });
        const result = addToGroup(without);
        emitGenerateLayerHierarchy(result);
        return result;
      }

      const position = dropPositionRef.current;
      const result = insertLayerNearTarget(
        without,
        targetId,
        draggedLayer,
        position,
      );
      if (result) {
        emitGenerateLayerHierarchy(result);
        return result;
      }

      emitGenerateLayerHierarchy(without);
      return without;
    });
  };

  const handleToggleCollapse = (layerId: number) => (collapsed: boolean) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (collapsed) {
        next.add(layerId);
      } else {
        next.delete(layerId);
      }
      return next;
    });
  };

  useEffect(() => {
    const unsub1 = on("workarea:initialized", () => setDisabled(false));
    const unsub2 = on("workarea:clear", () => {
      setLayers([]);
      setSelectedIds(new Set());
      setDisabled(true);
    });
    const unsub3 = on("workarea:addElement", (payload: AddElementPayload) => {
      setLayers((prev) => {
        if (getLayerById(prev, payload.elementId)) return prev;
        const newLayer: Layer = {
          id: payload.elementId,
          name: payload.layerName,
          isVisible: payload.isVisible,
          isLocked: payload.isLocked,
          children:
            payload.type === "group" ? (payload.children ?? []) : undefined,
        };
        return [...prev, newLayer];
      });
    });
    const unsub4 = on(
      "workarea:deleteElement",
      ({ elementId }: ElementIdPayload) => {
        setLayers((prev) => removeLayerById(prev, elementId));
      },
    );
    const unsub5 = on(
      "workarea:selectById",
      ({ elementsId }: SelectElementsByIdPayload) => {
        setSelectedIds(new Set(elementsId));
      },
    );
    const unsub6 = on(
      "layer:setHierarchy",
      ({ hierarchy }: ReorganizeLayersPayload) => {
        setLayers(hierarchy);
      },
    );
    // Mirror the canvas selection so actions that clear it (reordering, locking)
    // don't leave stale highlights behind.
    const unsub7 = on(
      "selection:changed",
      ({ selectedElements }: SelectionChangedPayload) => {
        setSelectedIds(new Set(selectedElements.map((el) => el.elementId)));
      },
    );
    return () => {
      unsub1();
      unsub2();
      unsub3();
      unsub4();
      unsub5();
      unsub6();
      unsub7();
    };
  }, [on]);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeContextMenu();
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        closeContextMenu();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [contextMenu, closeContextMenu]);

  useEffect(() => {
    const groupIds = getAllGroupIds(layers);
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      for (const id of groupIds) {
        if (!seenGroupIds.current.has(id)) {
          seenGroupIds.current.add(id);
          if (!prev.has(id)) {
            next.add(id);
          }
        }
      }
      return next;
    });
  }, [layers]);

  const handleContextMenu = (layer: Layer) => (e: React.MouseEvent) => {
    e.preventDefault();
    const [element] = request("workarea:getElement:get", {
      elementId: layer.id,
    });
    const canCrop = !!(
      element &&
      element instanceof ImageElement &&
      element.getCroppingBox()?.isCropped()
    );
    setContextMenu({ layer, x: e.clientX, y: e.clientY, canCrop });
  };

  const emitGenerateLayerHierarchy = (currentLayers: Layer[]) => {
    emit("layer:generateHierarchy", { hierarchy: currentLayers });
  };

  const handleLayerClick =
    (layer: Layer, isGroup: boolean) => (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target instanceof HTMLButtonElement ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLLabelElement
      )
        return;
      e.stopPropagation();

      let newSelected: Set<number>;
      if (e.ctrlKey) {
        newSelected = new Set(selectedIds);
        const ids = isGroup ? getAllChildIds(layer) : [layer.id];
        for (const id of ids) {
          if (newSelected.has(id)) {
            newSelected.delete(id);
          } else {
            newSelected.add(id);
          }
        }
      } else {
        newSelected = new Set(isGroup ? getAllChildIds(layer) : [layer.id]);
      }
      setSelectedIds(newSelected);
      emit("workarea:selectById", { elementsId: newSelected });
    };

  const handleAddNewGroup = () => {
    emit("workarea:addGroupElement");
  };

  const handleDeleteLayer = () => {
    for (const id of selectedIds) {
      emit("workarea:deleteElement", { elementId: id });
    }
  };

  const handleDropOnList = (e: React.DragEvent<HTMLUListElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const currentDraggedId = draggedId.current;
    if (currentDraggedId !== null) {
      setLayers((prev) => {
        const result = moveLayerToEnd(prev, currentDraggedId);
        endDrag();
        emitGenerateLayerHierarchy(result);
        return result;
      });
    }
  };

  return (
    <Layout
      variant="modal"
      header={<LayoutTitle title="Camadas:" background="elevated" />}
      body={
        <>
          <ul
            id="ul_layers-list"
            aria-disabled={disabled || undefined}
            className={styles.layerList}
            onDragOver={handleDragOver}
            onDrop={handleDropOnList}
          >
            {layers.map((layer) => {
              return renderLayer(layer, {
                getDragStart,
                onDragOver: handleDragOver,
                onDrop: handleOnDrop,
                onDragEnd: endDrag,
                getLayerClick: handleLayerClick,
                collapsedIds,
                getToggleCollapse: handleToggleCollapse,
                getItemDragOver: handleItemDragOver,
                getItemDragLeave: handleItemDragLeave,
                getContextMenu: handleContextMenu,
                hoverTarget,
                selectedIds,
                draggingId,
              });
            })}
          </ul>
          <div className={styles.buttons}>
            <button
              id="btn_add-group"
              className={styles.iconBtn}
              title="Adicionar Grupo"
              onClick={handleAddNewGroup}
            >
              <span
                className={styles.iconBtnIcon}
                style={
                  { "--icon-url": `url("${GroupIcon}")` } as React.CSSProperties
                }
              />
            </button>
            <button
              id="btn_delete-layer"
              className={styles.iconBtn}
              title="Deletar Camada"
              onClick={handleDeleteLayer}
            >
              <span
                className={styles.iconBtnIcon}
                style={
                  { "--icon-url": `url("${TrashIcon}")` } as React.CSSProperties
                }
              />
            </button>
          </div>
          {contextMenu && (
            <div
              ref={contextMenuRef}
              className={styles.contextMenu}
              style={{ top: contextMenu.y, left: contextMenu.x }}
            >
              <button
                className={styles.contextMenuItem}
                onClick={() => {
                  emit("dialog:elementFilters:open", {
                    layerId: contextMenu.layer.id,
                  });
                  closeContextMenu();
                }}
              >
                Editar Filtros do Elemento
              </button>
              <div className={styles.contextSeparator} />
              <button
                className={styles.contextMenuItem}
                onClick={() => {
                  emit("layer:export", {
                    layerId: contextMenu.layer.id,
                    transparent: true,
                  });
                  closeContextMenu();
                }}
              >
                Exportar Camada (fundo transparente)
              </button>
              <button
                className={styles.contextMenuItem}
                onClick={() => {
                  emit("layer:export", {
                    layerId: contextMenu.layer.id,
                    transparent: false,
                  });
                  closeContextMenu();
                }}
              >
                Exportar Camada (com canvas)
              </button>
              {contextMenu.canCrop && (
                <>
                  <div className={styles.contextSeparator} />
                  <button
                    className={styles.contextMenuItem}
                    onClick={() => {
                      emit("dialog:applyCrop:open", {
                        layerId: contextMenu.layer.id,
                      });
                      closeContextMenu();
                    }}
                  >
                    Aplicar Recorte
                  </button>
                </>
              )}
              <div className={styles.contextSeparator} />
              <button
                className={styles.contextMenuItem}
                onClick={() => {
                  emit("workarea:deleteElement", {
                    elementId: contextMenu.layer.id,
                  });
                  closeContextMenu();
                }}
              >
                Apagar Elemento
              </button>
            </div>
          )}
        </>
      }
    />
  );
};

export default LayersMenu;
