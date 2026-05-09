import { useMemo } from "react";
import { File, Folder, RefreshCw, FilePlus2 } from "lucide-react";
import type { FileNode } from "@/lib/api";

interface FileTreeProps {
  files: FileNode[];
  selected: string | null;
  onSelect: (path: string) => void;
  onRefresh: () => void;
  onNewFile: () => void;
}

interface TreeNode {
  name: string;
  path: string;
  is_dir: boolean;
  children: TreeNode[];
}

function buildTree(files: FileNode[]): TreeNode {
  const root: TreeNode = { name: "", path: "", is_dir: true, children: [] };
  const lookup = new Map<string, TreeNode>([["", root]]);

  for (const f of files) {
    const segments = f.path.split("/");
    let parentPath = "";
    let parent = root;
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const currentPath = parentPath ? `${parentPath}/${segment}` : segment;
      const isLeaf = i === segments.length - 1;
      let node = lookup.get(currentPath);
      if (!node) {
        node = {
          name: segment,
          path: currentPath,
          is_dir: isLeaf ? f.is_dir : true,
          children: [],
        };
        lookup.set(currentPath, node);
        parent.children.push(node);
      }
      parent = node;
      parentPath = currentPath;
    }
  }

  const sortRecursive = (n: TreeNode) => {
    n.children.sort((a, b) => {
      if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    n.children.forEach(sortRecursive);
  };
  sortRecursive(root);
  return root;
}

function NodeRow({
  node,
  depth,
  selected,
  onSelect,
}: {
  node: TreeNode;
  depth: number;
  selected: string | null;
  onSelect: (path: string) => void;
}) {
  const isSelected = selected === node.path;
  return (
    <div>
      <button
        onClick={() => !node.is_dir && onSelect(node.path)}
        disabled={node.is_dir}
        className={`flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs ${
          isSelected
            ? "bg-orange-500/15 text-orange-200"
            : "text-zinc-300 hover:bg-zinc-900"
        } ${node.is_dir ? "cursor-default" : "cursor-pointer"}`}
        style={{ paddingLeft: depth * 12 + 6 }}
      >
        {node.is_dir ? (
          <Folder size={12} className="text-zinc-500" />
        ) : (
          <File size={12} className="text-zinc-500" />
        )}
        <span className="truncate">{node.name}</span>
      </button>
      {node.is_dir &&
        node.children.map((c) => (
          <NodeRow
            key={c.path}
            node={c}
            depth={depth + 1}
            selected={selected}
            onSelect={onSelect}
          />
        ))}
    </div>
  );
}

export function FileTree({ files, selected, onSelect, onRefresh, onNewFile }: FileTreeProps) {
  const tree = useMemo(() => buildTree(files), [files]);

  return (
    <div className="flex h-full flex-col bg-zinc-950 border-r border-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-900 px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Workspace
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={onNewFile}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            title="New file"
          >
            <FilePlus2 size={13} />
          </button>
          <button
            onClick={onRefresh}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            title="Refresh"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto py-1">
        {tree.children.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-zinc-500">
            Workspace kosong. Minta agent untuk membuat file.
          </div>
        ) : (
          tree.children.map((c) => (
            <NodeRow
              key={c.path}
              node={c}
              depth={0}
              selected={selected}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}
