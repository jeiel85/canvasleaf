import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { CanvasNode, ViewportTransform } from './types/canvas';
import { getInitialSampleNodes } from './data/sampleVault';
import { WikiLinkExtractor } from './engines/WikiLinkExtractor';
import { AutoLayoutEngine } from './engines/AutoLayoutEngine';
import { CoordinateManager } from './engines/CoordinateManager';
import { InfiniteCanvas } from './components/InfiniteCanvas';
import { CanvasToolbar } from './components/CanvasToolbar';
import { VaultExplorerModal } from './components/VaultExplorerModal';
import { Minimap } from './components/Minimap';
import { Language, TRANSLATIONS } from './i18n/translations';
import { BoardStorage } from './engines/BoardStorage';
import { Preferences } from './engines/Preferences';
import { nextCardNumber } from './engines/CardNaming';
import { isMarkdownFileName, readTextFiles } from './engines/FileImport';

export function App() {
  // Language State (Defaults to Korean, persisted in localStorage when the browser allows it)
  const [lang, setLang] = useState<Language>(() => Preferences.loadLanguage());

  const handleLanguageChange = useCallback((newLang: Language) => {
    setLang(newLang);
    Preferences.saveLanguage(newLang);

    // Update guide card if present
    setNodes((prev) =>
      prev.map((node) => {
        if (node.id === 'canvasleaf-guide') {
          const t = TRANSLATIONS[newLang];
          return {
            ...node,
            title: t.guideTitle,
            contentSnippet: t.guideContent,
            filePath: newLang === 'ko' ? 'CanvasLeaf_가이드.md' : 'CanvasLeaf_Guide.md',
            tags: newLang === 'ko' ? ['가이드', 'PKM', '로컬우선'] : ['Guide', 'PKM', 'Local-First'],
          };
        }
        return node;
      })
    );
  }, []);

  // The last board this browser had open, if any (cards, edits, positions, viewport)
  const [saved] = useState(() => BoardStorage.load());

  // Nodes state
  const [nodes, setNodes] = useState<CanvasNode[]>(() => saved?.nodes ?? getInitialSampleNodes(lang));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [vaultName, setVaultName] = useState<string>(saved?.vaultName ?? 'Architecture_Design.canvas');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isVaultModalOpen, setIsVaultModalOpen] = useState<boolean>(false);

  // Viewport transformation state (Pan & Zoom)
  const [viewport, setViewport] = useState<ViewportTransform>(
    () =>
      saved?.viewport ?? {
        x: 100,
        y: 80,
        scale: 0.9,
      }
  );

  // Save the board shortly after every change so a reload keeps the user's work
  const [saveFailed, setSaveFailed] = useState(false);
  const latestBoard = useRef({ nodes, vaultName, viewport });
  latestBoard.current = { nodes, vaultName, viewport };
  const unsaved = useRef(false);
  useEffect(() => {
    unsaved.current = true;
    const timer = window.setTimeout(() => {
      unsaved.current = false;
      setSaveFailed(!BoardStorage.save({ nodes, vaultName, viewport }));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [nodes, vaultName, viewport]);
  // Reloading or closing the tab inside the 400 ms window (or while panning keeps
  // restarting it) must not drop the last edits: save right away when the page goes away.
  useEffect(() => {
    const flush = () => {
      if (!unsaved.current) return;
      unsaved.current = false;
      BoardStorage.save(latestBoard.current);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Auto-Wire: Automatically compute edges from nodes content
  const edges = useMemo(() => {
    return WikiLinkExtractor.buildEdgesFromNodes(nodes);
  }, [nodes]);

  // Update a single node
  const handleUpdateNode = useCallback((updatedNode: CanvasNode) => {
    setNodes((prev) => prev.map((n) => (n.id === updatedNode.id ? updatedNode : n)));
  }, []);

  // Delete a single node
  const handleDeleteNode = useCallback((nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setSelectedNodeId((prev) => (prev === nodeId ? null : prev));
  }, []);

  // Add a new card
  const handleAddNewCard = useCallback(() => {
    const centerCanvasX = Math.round((-viewport.x + window.innerWidth / 2) / viewport.scale - 160);
    const centerCanvasY = Math.round((-viewport.y + window.innerHeight / 2) / viewport.scale - 120);

    const newId = `note-${Date.now()}`;
    const prefix = lang === 'ko' ? '새메모' : 'NewNote';
    const num = nextCardNumber(prefix, nodes);
    const fileName = `${prefix}_${num}.md`;
    const defaultContent =
      lang === 'ko'
        ? `# ${prefix} ${num}\n\n여기에 마크다운을 입력하세요.\n[[SessionDB]] 또는 다른 카드와 자동 연결할 수 있습니다!`
        : `# ${prefix} ${num}\n\nType markdown here.\nConnect with other cards using [[SessionDB]]!`;

    const newNode: CanvasNode = {
      id: newId,
      filePath: fileName,
      title: fileName,
      contentSnippet: defaultContent,
      posX: centerCanvasX + (Math.random() * 60 - 30),
      posY: centerCanvasY + (Math.random() * 60 - 30),
      width: 320,
      height: 220,
      colorHex: '#3B82F6',
      tags: lang === 'ko' ? ['초안'] : ['draft'],
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newId);
  }, [viewport, nodes, lang]);

  // Add card at exact canvas position (e.g. double click)
  const handleAddCardAtPosition = useCallback(
    (canvasX: number, canvasY: number) => {
      const newId = `note-${Date.now()}`;
      const prefix = lang === 'ko' ? '아이디어' : 'Idea';
      const num = nextCardNumber(prefix, nodes);
      const fileName = `${prefix}_${num}.md`;
      const defaultContent =
        lang === 'ko'
          ? `# ${prefix} ${num}\n\n더블 클릭하여 편집하세요.\n[[SessionDB]] 또는 [[UserAuth]]`
          : `# ${prefix} ${num}\n\nDouble click to edit.\n[[SessionDB]] or [[UserAuth]]`;

      const newNode: CanvasNode = {
        id: newId,
        filePath: fileName,
        title: fileName,
        contentSnippet: defaultContent,
        posX: Math.round(canvasX - 160),
        posY: Math.round(canvasY - 110),
        width: 320,
        height: 220,
        colorHex: '#10B981',
        tags: lang === 'ko' ? ['아이디어'] : ['idea'],
      };
      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(newId);
    },
    [nodes, lang]
  );

  // Auto-Layout
  const handleAutoLayout = useCallback(() => {
    const layouted = AutoLayoutEngine.applyAutoLayout(nodes, edges);
    setNodes([...layouted]);
    const fitTransform = CoordinateManager.calculateFitToViewTransform(
      layouted,
      window.innerWidth,
      window.innerHeight
    );
    setViewport(fitTransform);
  }, [nodes, edges]);

  // Navigate / Pan to a specific card by title
  const handleNavigateToNode = useCallback(
    (targetTitle: string) => {
      const cleanTarget = targetTitle.toLowerCase().replace(/\.md$/i, '');
      const target = nodes.find(
        (n) =>
          n.title.toLowerCase().replace(/\.md$/i, '') === cleanTarget ||
          n.id.toLowerCase() === cleanTarget
      );

      if (target) {
        setSelectedNodeId(target.id);
        const targetCenterX = target.posX + target.width / 2;
        const targetCenterY = target.posY + target.height / 2;

        setViewport({
          x: window.innerWidth / 2 - targetCenterX * viewport.scale,
          y: window.innerHeight / 2 - targetCenterY * viewport.scale,
          scale: Math.max(viewport.scale, 0.85),
        });
      }
    },
    [nodes, viewport.scale]
  );

  // Zoom Controls
  const handleZoomIn = useCallback(() => {
    setViewport((prev) => ({
      ...prev,
      scale: Math.min(prev.scale * 1.2, 3.0),
    }));
  }, []);

  const handleZoomOut = useCallback(() => {
    setViewport((prev) => ({
      ...prev,
      scale: Math.max(prev.scale * 0.8, 0.15),
    }));
  }, []);

  const handleResetZoom = useCallback(() => {
    setViewport((prev) => ({
      ...prev,
      scale: 1.0,
    }));
  }, []);

  const handleFitView = useCallback(() => {
    const fitTransform = CoordinateManager.calculateFitToViewTransform(
      nodes,
      window.innerWidth,
      window.innerHeight
    );
    setViewport(fitTransform);
  }, [nodes]);

  // Reset to Sample Architecture
  const handleResetToSample = useCallback(() => {
    // The board in browser storage is the only copy of new cards and edits, and the
    // reset button is a small icon next to others: never wipe it on a single click.
    if (latestBoard.current.nodes.length > 0 && !window.confirm(TRANSLATIONS[lang].confirmResetDemo)) return;
    BoardStorage.clear();
    setNodes(getInitialSampleNodes(lang));
    setVaultName('Architecture_Design.canvas');
    setSelectedNodeId(null);
    setViewport({
      x: 100,
      y: 80,
      scale: 0.9,
    });
  }, [lang]);

  // Import files from disk (Drag & Drop or Manual)
  const handleImportFiles = useCallback(
    async (files: FileList | File[], startPos?: { x: number; y: number }) => {
      const newNodes: CanvasNode[] = [];
      let currentX = startPos ? startPos.x : 100;
      let currentY = startPos ? startPos.y : 100;

      // One unreadable file must not throw away the files already read
      const batch = Date.now();
      const { read, failed } = await readTextFiles(
        Array.from(files).filter((f) => isMarkdownFileName(f.name, ['.md', '.markdown', '.txt']))
      );
      read.forEach(({ file, text }, i) => {
        newNodes.push({
          id: `file-${batch}-${i}`,
          filePath: file.name,
          title: file.name,
          contentSnippet: text,
          posX: currentX,
          posY: currentY,
          width: 320,
          height: 240,
          colorHex: '#3B82F6',
          tags: lang === 'ko' ? ['가져옴'] : ['imported'],
        });

        currentX += 360;
        if (currentX > 1200) {
          currentX = 100;
          currentY += 280;
        }
      });

      if (newNodes.length > 0) {
        setNodes((prev) => [...prev, ...newNodes]);
        setVaultName('Imported_Vault');
      }
      if (failed.length > 0) {
        alert(TRANSLATIONS[lang].filesNotRead.replace('{files}', failed.join('\n')));
      }
    },
    [lang]
  );

  // Handle Drag and Drop files onto canvas
  const handleDropFiles = useCallback(
    (files: FileList, canvasX: number, canvasY: number) => {
      void handleImportFiles(files, { x: canvasX, y: canvasY });
    },
    [handleImportFiles]
  );

  // Modern File System Access API (Local Folder Picker)
  const handleOpenDirectoryPicker = useCallback(async () => {
    try {
      if ('showDirectoryPicker' in window) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const dirHandle = await (window as any).showDirectoryPicker();
        const t = TRANSLATIONS[lang];

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const markdownEntries: any[] = [];
        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file' && isMarkdownFileName(entry.name, ['.md'])) markdownEntries.push(entry);
        }
        // One unreadable file (moved, locked, permission revoked) must not abort the whole folder
        const { read, failed } = await readTextFiles(
          markdownEntries.map((entry) => ({
            name: entry.name as string,
            text: async () => (await entry.getFile()).text() as Promise<string>,
          }))
        );
        const failedNotice = failed.length > 0 ? t.filesNotRead.replace('{files}', failed.join('\n')) : '';

        if (read.length === 0) {
          // Keep the current board and its name instead of relabelling it as this folder
          alert(failed.length > 0 ? failedNotice : t.noMarkdownInFolder);
          return;
        }

        // Opening a folder replaces the board, and the board in browser storage is the only
        // copy of edits and new cards (nothing is written back to disk): ask first.
        const current = latestBoard.current.nodes.length;
        if (current > 0 && !window.confirm(t.confirmReplaceBoard.replace('{count}', String(current)))) return;

        const loadedNodes: CanvasNode[] = [];
        let startX = 120;
        let startY = 120;
        for (const { file, text } of read) {
          loadedNodes.push({
            // File names are unique within a folder; keep non-ASCII names (e.g. Korean) distinct
            id: `saf-${encodeURIComponent(file.name)}`,
            filePath: file.name,
            title: file.name,
            contentSnippet: text,
            posX: startX,
            posY: startY,
            width: 320,
            height: 240,
            colorHex: '#10B981',
            tags: lang === 'ko' ? ['로컬폴더'] : ['local-folder'],
          });

          startX += 360;
          if (startX > 1300) {
            startX = 120;
            startY += 280;
          }
        }

        setVaultName(dirHandle.name);
        setNodes(loadedNodes);
        const fitTransform = CoordinateManager.calculateFitToViewTransform(
          loadedNodes,
          window.innerWidth,
          window.innerHeight
        );
        setViewport(fitTransform);
        if (failedNotice) alert(failedNotice);
      } else {
        alert(
          lang === 'ko'
            ? '현재 브라우저에서 File System Access API를 지원하지 않습니다. 파일 가져오기 또는 드래그 앤 드롭을 이용해주세요!'
            : 'File System Access API is not supported in this browser. You can use Drag & Drop or Import Files!'
        );
      }
    } catch (err: unknown) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Directory picker error:', err);
        alert(TRANSLATIONS[lang].openFolderFailed);
      }
    }
  }, [lang]);

  // Export as JSON Canvas format
  const handleExportJson = useCallback(() => {
    const canvasData = {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: 'file',
        file: n.filePath,
        x: n.posX,
        y: n.posY,
        width: n.width,
        height: n.height,
        color: n.colorHex,
      })),
      edges: edges.map((e) => ({
        id: e.edgeId,
        fromNode: e.fromNodeId,
        toNode: e.toNodeId,
        label: e.label || '',
      })),
    };

    const blob = new Blob([JSON.stringify(canvasData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${vaultName.replace(/\.canvas$/i, '')}.canvas`;
    a.click();
    // Revoking right after click() can cancel the download in Firefox and Safari
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [nodes, edges, vaultName]);

  // Export as High-Resolution PNG
  const handleExportPng = useCallback(() => {
    if (nodes.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      minX = Math.min(minX, n.posX);
      minY = Math.min(minY, n.posY);
      maxX = Math.max(maxX, n.posX + n.width);
      maxY = Math.max(maxY, n.posY + n.height);
    }

    const padding = 60;
    const canvasWidth = maxX - minX + padding * 2;
    const canvasHeight = maxY - minY + padding * 2;

    const exportCanvas = document.createElement('canvas');
    const dpr = 2; // High-res retina
    exportCanvas.width = canvasWidth * dpr;
    exportCanvas.height = canvasHeight * dpr;

    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);

    // Dark Background
    ctx.fillStyle = '#0F1115';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Subtle Dot Grid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let x = 0; x < canvasWidth; x += 24) {
      for (let y = 0; y < canvasHeight; y += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const offsetX = -minX + padding;
    const offsetY = -minY + padding;

    // Draw Bézier Edges
    const nodeMap = new Map<string, CanvasNode>();
    for (const n of nodes) {
      nodeMap.set(n.id, n);
    }

    for (const edge of edges) {
      const from = nodeMap.get(edge.fromNodeId);
      const to = nodeMap.get(edge.toNodeId);
      if (from && to) {
        const edgePath = CoordinateManager.computeCubicBezierEdge(from, to);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(edgePath.start.x + offsetX, edgePath.start.y + offsetY);
        ctx.bezierCurveTo(
          edgePath.cp1.x + offsetX,
          edgePath.cp1.y + offsetY,
          edgePath.cp2.x + offsetX,
          edgePath.cp2.y + offsetY,
          edgePath.end.x + offsetX,
          edgePath.end.y + offsetY
        );
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Edge label badge if present
        if (edge.label) {
          ctx.fillStyle = '#181B22';
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 1;
          const lx = edgePath.labelPos.x + offsetX;
          const ly = edgePath.labelPos.y + offsetY;
          ctx.beginPath();
          ctx.roundRect(lx - 30, ly - 10, 60, 20, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#6EE7B7';
          ctx.font = '10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`[[${edge.label}]]`, lx, ly);
        }
        ctx.restore();
      }
    }

    // Draw Nodes
    for (const node of nodes) {
      const nx = node.posX + offsetX;
      const ny = node.posY + offsetY;

      // Card Body
      ctx.save();
      ctx.fillStyle = '#16191E';
      ctx.strokeStyle = '#282C34';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(nx, ny, node.width, node.height, 12);
      ctx.fill();
      ctx.stroke();

      // Top color strip
      ctx.fillStyle = node.colorHex;
      ctx.beginPath();
      ctx.roundRect(nx, ny, node.width, 4, [12, 12, 0, 0]);
      ctx.fill();

      // Title
      ctx.fillStyle = '#F3F4F6';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(node.title, nx + 14, ny + 26);

      // Divider
      ctx.strokeStyle = '#23272F';
      ctx.beginPath();
      ctx.moveTo(nx, ny + 36);
      ctx.lineTo(nx + node.width, ny + 36);
      ctx.stroke();

      // Content preview lines
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '11px sans-serif';
      const lines = node.contentSnippet.split('\n').slice(0, 7);
      lines.forEach((line, idx) => {
        ctx.fillText(line.substring(0, 38), nx + 14, ny + 56 + idx * 18);
      });

      ctx.restore();
    }

    // Download PNG
    const pngUrl = exportCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `CanvasLeaf-${vaultName.replace(/\.canvas$/i, '')}.png`;
    a.click();
  }, [nodes, edges, vaultName]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0F1115]">
      {/* Top and Bottom Toolbars */}
      <CanvasToolbar
        vaultName={vaultName}
        zoomPercent={Math.round(viewport.scale * 100)}
        searchQuery={searchQuery}
        lang={lang}
        onLanguageChange={handleLanguageChange}
        onSearchChange={setSearchQuery}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onFitView={handleFitView}
        onAddNewCard={handleAddNewCard}
        onAutoLayout={handleAutoLayout}
        onExportPng={handleExportPng}
        onExportJson={handleExportJson}
        onOpenVaultModal={() => setIsVaultModalOpen(true)}
        onResetToSample={handleResetToSample}
      />

      {/* 60fps Infinite 2D Viewport */}
      <InfiniteCanvas
        nodes={nodes}
        edges={edges}
        viewport={viewport}
        selectedNodeId={selectedNodeId}
        searchQuery={searchQuery}
        lang={lang}
        onViewportChange={setViewport}
        onSelectNode={setSelectedNodeId}
        onUpdateNode={handleUpdateNode}
        onDeleteNode={handleDeleteNode}
        onNavigateToNode={handleNavigateToNode}
        onAddCardAtPosition={handleAddCardAtPosition}
        onDropFiles={handleDropFiles}
      />

      {/* Floating Minimap */}
      <Minimap
        nodes={nodes}
        viewport={viewport}
        containerWidth={window.innerWidth}
        containerHeight={window.innerHeight}
        onNavigate={(cx, cy) => {
          setViewport((prev) => ({
            ...prev,
            x: window.innerWidth / 2 - cx * prev.scale,
            y: window.innerHeight / 2 - cy * prev.scale,
          }));
        }}
      />

      {/* Local Vault Explorer Modal */}
      <VaultExplorerModal
        isOpen={isVaultModalOpen}
        onClose={() => setIsVaultModalOpen(false)}
        nodes={nodes}
        lang={lang}
        onSelectNode={(id) => {
          setSelectedNodeId(id);
          const target = nodes.find((n) => n.id === id);
          if (target) {
            setViewport({
              x: window.innerWidth / 2 - (target.posX + target.width / 2) * viewport.scale,
              y: window.innerHeight / 2 - (target.posY + target.height / 2) * viewport.scale,
              scale: viewport.scale,
            });
          }
        }}
        onImportFiles={handleImportFiles}
        onOpenDirectoryPicker={handleOpenDirectoryPicker}
      />

      {saveFailed && (
        <div
          role="status"
          className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-24px)] px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs"
        >
          {TRANSLATIONS[lang].saveFailed}
        </div>
      )}
    </div>
  );
}
