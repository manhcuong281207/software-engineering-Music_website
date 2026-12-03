import React, { useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  defaultDropAnimationSideEffects,
  MeasuringStrategy,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  Disc3,
  GripVertical,
  Play,
  Pause,
  Plus,
  Trash2,
  Save,
  Music,
  Calendar,
  Loader2,
  Search,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  Check,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Modal } from "#/components/ui/Modal";
import { Button } from "#/components/ui/Button";
import { CoverImage } from "#/components/ui/CoverImage";
import { StatusBadge } from "#/components/ui/StatusBadge";
import { SimpleAudioPlayer } from "#/components/ui/SimpleAudioPlayer";
import {
  getArtistAlbumSongsApi,
  getMySongsApi,
  addSongToAlbumApi,
  removeSongFromAlbumApi,
  reorderSongsInAlbumApi,
} from "#/api/catalog";
import { formatDuration, formatDate } from "#/utils/formatters";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const sortTracksByOrder = (list = []) =>
  [...list].sort((a, b) => {
    const orderA = a.trackNumber ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.trackNumber ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;

    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeA - timeB;
  });

const dropAnimationConfig = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.4",
      },
    },
  }),
};

const stopDragPropagation = (e) => {
  e.stopPropagation();
};

// ─── SHARED TRACK ROW VISUAL ──────────────────────────────────────────────────

const TrackRowContent = ({
  track,
  index,
  totalTracks,
  originalIndex,
  isPlaying,
  isOverlay = false,
  isConfirmingRemove = false,
  isRemoving = false,
  onTogglePreview,
  onMoveStep,
  onRequestRemove,
  onConfirmRemove,
  onCancelRemove,
}) => {
  const positionDelta =
    typeof originalIndex === "number" ? originalIndex - index : 0;

  return (
    <div className="flex items-center justify-between gap-2 w-full min-w-0">
      {/* Bên trái: Handle kéo thả + Track Number + Play + Info */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        {/* Tay cầm kéo thả */}
        <div
          className={`p-1 rounded-md transition-colors touch-none flex-shrink-0 ${
            isOverlay
              ? "text-[#fa2d48] cursor-grabbing"
              : "text-neutral-600 group-hover:text-neutral-300 hover:text-[#fa2d48] cursor-grab active:cursor-grabbing"
          }`}
          title="Kéo thả để thay đổi vị trí (kéo sát mép trên/dưới để tự động cuộn)"
        >
          <GripVertical size={16} />
        </div>

        {/* Số thứ tự track + chỉ báo đổi vị trí */}
        <div className="w-8 flex flex-col items-center justify-center flex-shrink-0 leading-none">
          <span
            className={`text-xs font-mono font-bold ${
              positionDelta !== 0 ? "text-[#fa2d48]" : "text-neutral-400"
            }`}
          >
            {index + 1}
          </span>
          {positionDelta !== 0 && (
            <span
              className={`text-[9px] font-mono font-semibold mt-0.5 ${
                positionDelta > 0 ? "text-emerald-400" : "text-amber-400"
              }`}
              title={`Vị trí gốc: #${originalIndex + 1}`}
            >
              {positionDelta > 0 ? `↑${originalIndex + 1}` : `↓${originalIndex + 1}`}
            </span>
          )}
        </div>

        {/* Nút Play nghe thử */}
        <button
          type="button"
          onPointerDown={stopDragPropagation}
          onTouchStart={stopDragPropagation}
          onKeyDown={stopDragPropagation}
          onClick={(e) => {
            e.stopPropagation();
            onTogglePreview?.(track);
          }}
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer flex-shrink-0 ${
            isPlaying
              ? "bg-[#fa2d48] text-white"
              : "text-neutral-400 hover:text-white hover:bg-[#fa2d48]"
          }`}
          title={isPlaying ? "Dừng nghe thử" : "Nghe thử"}
        >
          {isPlaying ? (
            <Pause size={12} fill="currentColor" />
          ) : (
            <Play size={12} fill="currentColor" className="ml-0.5" />
          )}
        </button>

        {/* Cover & Tên bài hát */}
        <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-800">
          <CoverImage
            src={track.coverImage}
            alt={track.title}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-bold truncate transition-colors ${
              isPlaying || isOverlay
                ? "text-[#fa2d48]"
                : "text-white group-hover:text-[#fa2d48]"
            }`}
          >
            {track.title}
          </p>
          <p className="text-[11px] text-neutral-400 truncate">
            {track.ownerName}
            {track.explicit && (
              <span className="ml-1.5 px-1 py-0.2 rounded text-[9px] bg-neutral-800 text-neutral-400 uppercase font-bold">
                18+
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Bên phải: Thời lượng, Trạng thái, Nút lên/xuống nhanh & Gỡ */}
      <div
        className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0"
        onPointerDown={stopDragPropagation}
        onTouchStart={stopDragPropagation}
        onKeyDown={stopDragPropagation}
      >
        <span className="text-xs text-neutral-400 font-mono hidden sm:inline-block mr-1">
          {formatDuration(track.durationSeconds)}
        </span>

        <StatusBadge status={track.status} size="sm" />

        {!isOverlay && !isConfirmingRemove && (
          <>
            {/* Nút di chuyển nhanh lên/xuống 1 bậc */}
            <div className="flex items-center gap-0.5 sm:opacity-60 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                disabled={index === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveStep?.(index, index - 1);
                }}
                className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Đưa lên 1 vị trí"
              >
                <ChevronUp size={14} />
              </button>
              <button
                type="button"
                disabled={index === totalTracks - 1}
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveStep?.(index, index + 1);
                }}
                className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Đưa xuống 1 vị trí"
              >
                <ChevronDown size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestRemove?.(track.id);
              }}
              disabled={isRemoving}
              className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
              title="Gỡ bài hát khỏi Album (chuyển thành Single)"
            >
              <Trash2 size={14} />
            </button>
          </>
        )}

        {/* Xác nhận gỡ inline chuẩn Dark Theme */}
        {!isOverlay && isConfirmingRemove && (
          <div className="flex items-center gap-1 bg-rose-500/15 border border-rose-500/30 rounded-lg px-2 py-1">
            <span className="text-[10px] text-rose-300 font-semibold hidden sm:inline">
              Gỡ bài?
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onConfirmRemove?.(track.id);
              }}
              disabled={isRemoving}
              className="p-1 rounded bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
              title="Xác nhận gỡ khỏi Album"
            >
              <Check size={12} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancelRemove?.();
              }}
              disabled={isRemoving}
              className="p-1 rounded bg-neutral-700 hover:bg-neutral-600 text-neutral-200 transition-colors cursor-pointer"
              title="Hủy"
            >
              <X size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── SORTABLE TRACK ROW ───────────────────────────────────────────────────────

const SortableTrackRow = ({
  track,
  index,
  totalTracks,
  originalIndex,
  isPlaying,
  isConfirmingRemove,
  isRemoving,
  onTogglePreview,
  onMoveStep,
  onRequestRemove,
  onConfirmRemove,
  onCancelRemove,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: track.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 200ms cubic-bezier(0.25, 1, 0.5, 1)",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`flex items-center px-3 py-2.5 sm:px-3.5 sm:py-3 select-none group transition-colors cursor-grab active:cursor-grabbing ${
        isDragging
          ? "opacity-35 bg-[#fa2d48]/5 border border-dashed border-[#fa2d48]/60 rounded-xl my-0.5"
          : "hover:bg-white/[0.03]"
      }`}
    >
      <TrackRowContent
        track={track}
        index={index}
        totalTracks={totalTracks}
        originalIndex={originalIndex}
        isPlaying={isPlaying}
        isConfirmingRemove={isConfirmingRemove}
        isRemoving={isRemoving}
        onTogglePreview={onTogglePreview}
        onMoveStep={onMoveStep}
        onRequestRemove={onRequestRemove}
        onConfirmRemove={onConfirmRemove}
        onCancelRemove={onCancelRemove}
      />
    </div>
  );
};

// ─── MAIN MODAL COMPONENT ─────────────────────────────────────────────────────

export const AlbumDetailModal = ({ isOpen, onClose, album }) => {
  const queryClient = useQueryClient();

  // State cục bộ
  const [draftOrderIds, setDraftOrderIds] = useState(null);
  const [activeDragId, setActiveDragId] = useState(null);
  const [previewSong, setPreviewSong] = useState(null);
  const [isAddSongOpen, setIsAddSongOpen] = useState(false);
  const [addSearchInput, setAddSearchInput] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [confirmClose, setConfirmClose] = useState(false);

  // Reset state khi đóng modal hoặc đổi sang album khác
  const [prevSessionKey, setPrevSessionKey] = useState(
    `${isOpen}-${album?.id || ""}`
  );
  const currentSessionKey = `${isOpen}-${album?.id || ""}`;
  if (currentSessionKey !== prevSessionKey) {
    setPrevSessionKey(currentSessionKey);
    setDraftOrderIds(null);
    setActiveDragId(null);
    setPreviewSong(null);
    setIsAddSongOpen(false);
    setAddSearchInput("");
    setConfirmRemoveId(null);
    setConfirmClose(false);
  }

  // Sensors cho chuột, cảm ứng & bàn phím
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // ── FETCH BÀI HÁT TRONG ALBUM (ENDPOINT ARTIST: BAO GỒM PENDING/APPROVED) ──
  const { data: albumSongsRes, isLoading: isLoadingTracks } = useQuery({
    queryKey: ["albumSongs", album?.id],
    queryFn: () => getArtistAlbumSongsApi(album.id, { page: 0, size: 100 }),
    enabled: isOpen && !!album?.id,
    retry: 1,
    staleTime: 1000 * 60 * 2,
  });

  // Danh sách bài hát chuẩn từ server, đã sắp xếp theo trackNumber ASC
  const serverTracks = useMemo(
    () => sortTracksByOrder(albumSongsRes?.data?.content || []),
    [albumSongsRes]
  );

  // Map vị trí gốc từ server (songId -> index)
  const originalIndexMap = useMemo(() => {
    const map = new Map();
    serverTracks.forEach((track, idx) => {
      map.set(track.id, idx);
    });
    return map;
  }, [serverTracks]);

  // Danh sách bài hát đang hiển thị (áp dụng thứ tự kéo thả nếu có)
  const tracks = useMemo(() => {
    if (!draftOrderIds) return serverTracks;
    const byId = new Map(serverTracks.map((t) => [t.id, t]));
    const ordered = [];
    const seen = new Set();

    draftOrderIds.forEach((id) => {
      const item = byId.get(id);
      if (item) {
        ordered.push(item);
        seen.add(id);
      }
    });

    serverTracks.forEach((item) => {
      if (!seen.has(item.id)) {
        ordered.push(item);
      }
    });

    return ordered;
  }, [serverTracks, draftOrderIds]);

  // Kiểm tra chính xác xem thứ tự hiện tại có khác server không
  const hasOrderChanged = useMemo(() => {
    if (!draftOrderIds || tracks.length !== serverTracks.length) return false;
    return tracks.some((t, idx) => t.id !== serverTracks[idx]?.id);
  }, [draftOrderIds, tracks, serverTracks]);

  const activeDragIndex = useMemo(
    () =>
      activeDragId ? tracks.findIndex((t) => t.id === activeDragId) : -1,
    [activeDragId, tracks]
  );
  const activeDragTrack =
    activeDragIndex >= 0 ? tracks[activeDragIndex] : null;

  // ── FETCH TẤT CẢ BÀI HÁT CỦA NGHỆ SĨ ĐỂ THÊM VÀO ALBUM ──
  const { data: mySongsRes } = useQuery({
    queryKey: ["mySongsForAlbumAdd"],
    queryFn: () => getMySongsApi({ page: 0, size: 100, isDeleted: false }),
    enabled: isOpen && isAddSongOpen,
    staleTime: 1000 * 60 * 2,
  });

  const allMySongs = mySongsRes?.data?.content || [];
  const availableSongs = allMySongs.filter(
    (s) => !tracks.some((t) => t.id === s.id)
  );
  const filteredAvailableSongs = addSearchInput
    ? availableSongs.filter((s) =>
        s.title?.toLowerCase().includes(addSearchInput.toLowerCase().trim())
      )
    : availableSongs;

  // ── MUTATION: THÊM BÀI HÁT VÀO ALBUM ──
  const addSongMutation = useMutation({
    mutationFn: (song) => {
      const nextTrackNumber =
        tracks.reduce((max, t) => Math.max(max, t.trackNumber || 0), 0) + 1;
      return addSongToAlbumApi(album.id, {
        songId: song.id,
        trackNumber: nextTrackNumber,
      });
    },
    onSuccess: (_, song) => {
      toast.success("Đã thêm bài hát vào Album!", {
        description: `"${song.title}" đã được gán vào ${album.title}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["albumSongs", album.id] });
      queryClient.invalidateQueries({ queryKey: ["myAlbums"] });
      queryClient.invalidateQueries({ queryKey: ["mySongs"] });
    },
    onError: (err) => {
      toast.error("Thêm bài hát thất bại", {
        description: err.response?.data?.message || "Vui lòng thử lại sau.",
      });
    },
  });

  // ── MUTATION: GỠ BÀI HÁT KHỎI ALBUM ──
  const removeSongMutation = useMutation({
    mutationFn: (songId) => removeSongFromAlbumApi(album.id, songId),
    onSuccess: (_, songId) => {
      setConfirmRemoveId(null);
      if (previewSong?.id === songId) {
        setPreviewSong(null);
      }
      toast.success("Đã gỡ bài hát khỏi Album!", {
        description: "Bài hát đã được tách thành Đĩa đơn (Single) độc lập.",
      });
      queryClient.invalidateQueries({ queryKey: ["albumSongs", album.id] });
      queryClient.invalidateQueries({ queryKey: ["myAlbums"] });
      queryClient.invalidateQueries({ queryKey: ["mySongs"] });
    },
    onError: (err) => {
      setConfirmRemoveId(null);
      toast.error("Gỡ bài hát thất bại", {
        description: err.response?.data?.message || "Vui lòng thử lại sau.",
      });
    },
  });

  // ── MUTATION: LƯU THỨ TỰ TRACKS MỚI (OPTIMISTIC CACHE UPDATE) ──
  const reorderMutation = useMutation({
    mutationFn: (orderedTracks) => {
      const songOrders = orderedTracks.map((track, idx) => ({
        songId: track.id,
        trackNumber: idx + 1,
      }));
      return reorderSongsInAlbumApi(album.id, { songOrders });
    },
    onSuccess: (_, orderedTracks) => {
      const normalizedTracks = orderedTracks.map((track, idx) => ({
        ...track,
        trackNumber: idx + 1,
      }));

      // Cập nhật thẳng cache React Query trước khi invalidate để không bao giờ bị giật/nhảy về thứ tự cũ
      queryClient.setQueryData(["albumSongs", album.id], (old) => {
        if (!old?.data) {
          return {
            success: true,
            data: { content: normalizedTracks },
          };
        }
        return {
          ...old,
          data: {
            ...old.data,
            content: normalizedTracks,
          },
        };
      });

      setDraftOrderIds(null);
      setConfirmClose(false);

      toast.success("Cập nhật thứ tự bài hát thành công!", {
        description: "Thứ tự phát nhạc trong album đã được đồng bộ.",
      });

      queryClient.invalidateQueries({ queryKey: ["albumSongs", album.id] });
      queryClient.invalidateQueries({ queryKey: ["mySongs"] });
      queryClient.invalidateQueries({ queryKey: ["artistRecentSongs"] });
    },
    onError: (err) => {
      toast.error("Lưu thứ tự thất bại", {
        description: err.response?.data?.message || "Vui lòng thử lại sau.",
      });
    },
  });

  // ── HANDLERS KÉO THẢ & DI CHUYỂN NHANH ──
  const applyReorderedList = useCallback(
    (newTracks) => {
      const newIds = newTracks.map((t) => t.id);
      const isBackToServerOrder =
        newIds.length === serverTracks.length &&
        newIds.every((id, idx) => id === serverTracks[idx]?.id);

      setDraftOrderIds(isBackToServerOrder ? null : newIds);
      setConfirmClose(false);
    },
    [serverTracks]
  );

  const handleDragStart = useCallback((event) => {
    setActiveDragId(event.active.id);
    setConfirmRemoveId(null);
  }, []);

  const handleDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      setActiveDragId(null);

      if (!over || active.id === over.id) return;

      const oldIndex = tracks.findIndex((t) => t.id === active.id);
      const newIndex = tracks.findIndex((t) => t.id === over.id);

      if (oldIndex !== -1 && newIndex !== -1) {
        applyReorderedList(arrayMove(tracks, oldIndex, newIndex));
      }
    },
    [tracks, applyReorderedList]
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragId(null);
  }, []);

  const handleMoveStep = useCallback(
    (fromIndex, toIndex) => {
      if (toIndex < 0 || toIndex >= tracks.length) return;
      applyReorderedList(arrayMove(tracks, fromIndex, toIndex));
    },
    [tracks, applyReorderedList]
  );

  const handleResetOrder = useCallback(() => {
    setDraftOrderIds(null);
    setConfirmClose(false);
  }, []);

  const handleTogglePreview = useCallback((track) => {
    setPreviewSong((prev) => (prev?.id === track.id ? null : track));
  }, []);

  const handleRequestClose = useCallback(() => {
    if (reorderMutation.isPending) return;
    if (hasOrderChanged) {
      setConfirmClose(true);
      return;
    }
    onClose();
  }, [hasOrderChanged, reorderMutation.isPending, onClose]);

  const handleSaveAndClose = async () => {
    try {
      await reorderMutation.mutateAsync(tracks);
      onClose();
    } catch {
      // Lỗi đã được xử lý toast trong onError của reorderMutation
    }
  };

  if (!album) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleRequestClose}
      title="Chi tiết Album & Quản lý Tracklist"
      description="Kéo thả để sắp xếp thứ tự phát nhạc, thêm hoặc gỡ bài hát khỏi Album."
      maxWidth="max-w-3xl"
      disableBodyScroll
      closeOnOverlayClick={!reorderMutation.isPending}
    >
      <div className="flex flex-col flex-1 min-h-0 gap-3.5">
        {/* ── 1. HEADER ALBUM BANNER (CỐ ĐỊNH PHÍA TRÊN) ── */}
        <div className="shrink-0 flex items-center gap-4 p-3.5 rounded-2xl bg-[#141414] border border-white/[0.05]">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 bg-neutral-800 shadow-lg relative">
            <CoverImage
              src={album.coverImage}
              alt={album.title}
              className="w-full h-full object-cover"
              isAlbum
            />
            <div className="absolute top-1 right-1">
              <span className="px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-md text-[9px] font-black text-white uppercase">
                {album.albumType || "ALBUM"}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={album.status} size="sm" />
              <span className="text-[11px] text-neutral-400 flex items-center gap-1 font-mono">
                <Calendar size={12} />{" "}
                {formatDate(album.releaseDate || album.createdAt)}
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-black text-white tracking-tight truncate">
              {album.title}
            </h2>

            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <span>
                Tổng số: <strong className="text-white">{tracks.length} bài hát</strong>
              </span>
              {album.description && (
                <>
                  <span className="text-neutral-600">•</span>
                  <span className="truncate italic text-neutral-400">
                    "{album.description}"
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ── 2. AUDIO PREVIEW NẾU ĐANG PHÁT ── */}
        {previewSong && (
          <div className="shrink-0 animate-in fade-in duration-200">
            <SimpleAudioPlayer
              src={previewSong.audioUrl}
              title={`Đang nghe thử: ${previewSong.title}`}
              autoPlay
              onClose={() => setPreviewSong(null)}
            />
          </div>
        )}

        {/* ── 3. THANH HÀNH ĐỘNG TRACKLIST (LUÔN CỐ ĐỊNH TRONG TẦM MẮT) ── */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Disc3 size={15} className="text-[#fa2d48]" />
              Danh sách bài hát ({tracks.length})
            </span>
            {hasOrderChanged && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                Thứ tự chưa lưu
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasOrderChanged && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={reorderMutation.isPending}
                  onClick={handleResetOrder}
                  className="text-xs text-neutral-300"
                >
                  <RotateCcw size={13} /> Hoàn tác
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={reorderMutation.isPending}
                  onClick={() => reorderMutation.mutate(tracks)}
                  className="shadow-[0_2px_12px_rgba(250,45,72,0.4)]"
                >
                  <Save size={14} /> Lưu thứ tự mới
                </Button>
              </>
            )}

            <Button
              type="button"
              variant="dark"
              size="sm"
              onClick={() => setIsAddSongOpen((prev) => !prev)}
              className="bg-white/10 hover:bg-white/20 text-xs"
            >
              <Plus size={14} />{" "}
              {isAddSongOpen ? "Đóng chọn bài" : "Thêm bài vào Album"}
            </Button>
          </div>
        </div>

        {/* ── 4. PHÂN VÙNG CHỌN BÀI HÁT THÊM VÀO ALBUM (COLLAPSIBLE) ── */}
        {isAddSongOpen && (
          <div className="shrink-0 p-3.5 rounded-2xl bg-[#141414] border border-[#fa2d48]/25 space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Plus size={14} className="text-[#fa2d48]" />
                Chọn bài hát của bạn để thêm vào Album
              </h4>
              <span className="text-[11px] text-neutral-400">
                {availableSongs.length} bài hát khả dụng
              </span>
            </div>

            {hasOrderChanged && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]">
                <AlertCircle size={14} className="flex-shrink-0" />
                <span>
                  Vui lòng bấm <strong>Lưu thứ tự mới</strong> hoặc{" "}
                  <strong>Hoàn tác</strong> trước khi thêm bài hát mới.
                </span>
              </div>
            )}

            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
              />
              <input
                type="text"
                placeholder="Tìm bài hát để thêm..."
                value={addSearchInput}
                onChange={(e) => setAddSearchInput(e.target.value)}
                className="w-full h-8 bg-[#1f1f1f] text-white text-xs rounded-xl pl-9 pr-3 outline-none border border-neutral-700/60 focus:border-white/60"
              />
            </div>

            <div className="max-h-36 overflow-y-auto scrollbar-thin divide-y divide-white/[0.03] rounded-xl bg-[#1a1a1a]">
              {filteredAvailableSongs.length === 0 ? (
                <div className="py-5 text-center text-xs text-neutral-500">
                  {addSearchInput
                    ? "Không tìm thấy bài hát nào khớp."
                    : "Tất cả bài hát của bạn đã được thêm vào album này."}
                </div>
              ) : (
                filteredAvailableSongs.map((song) => (
                  <div
                    key={song.id}
                    className="flex items-center justify-between p-2.5 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-800">
                        <CoverImage
                          src={song.coverImage}
                          alt={song.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {song.title}
                        </p>
                        <p className="text-[10px] text-neutral-400">
                          {formatDuration(song.durationSeconds)} •{" "}
                          {song.status === "APPROVED" ? "Đã duyệt" : "Chờ duyệt"}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={addSongMutation.isPending || hasOrderChanged}
                      onClick={() => addSongMutation.mutate(song)}
                      className="h-7 px-3 text-[11px]"
                    >
                      <Plus size={12} /> Thêm
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ── 5. VÙNG CUỘN ĐỘC LẬP CHO DANH SÁCH TRACKLIST (AUTO-SCROLL CHÍNH XÁC) ── */}
        <div className="flex-1 min-h-[150px] overflow-y-auto scrollbar-thin rounded-2xl bg-[#141414] border border-white/[0.05]">
          {isLoadingTracks ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2 text-neutral-400 text-xs">
              <Loader2 size={18} className="animate-spin text-[#fa2d48]" />
              Đang tải danh sách bài hát trong Album...
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-14 px-4 text-center space-y-2">
              <Music size={28} className="text-neutral-600 mx-auto" />
              <p className="text-xs font-bold text-white">
                Album này chưa có bài hát nào
              </p>
              <p className="text-[11px] text-neutral-400 max-w-xs mx-auto">
                Bấm nút "Thêm bài vào Album" ở trên để đưa các bài hát của bạn vào ấn phẩm này.
              </p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis]}
              measuring={{
                droppable: {
                  strategy: MeasuringStrategy.WhileDragging,
                },
              }}
              autoScroll={{
                threshold: { x: 0, y: 0.22 },
                acceleration: 16,
                interval: 5,
              }}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={handleDragCancel}
            >
              <SortableContext
                items={tracks.map((t) => t.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="divide-y divide-white/[0.04]">
                  {tracks.map((track, index) => (
                    <SortableTrackRow
                      key={track.id}
                      track={track}
                      index={index}
                      totalTracks={tracks.length}
                      originalIndex={originalIndexMap.get(track.id)}
                      isPlaying={previewSong?.id === track.id}
                      isConfirmingRemove={confirmRemoveId === track.id}
                      isRemoving={removeSongMutation.isPending}
                      onTogglePreview={handleTogglePreview}
                      onMoveStep={handleMoveStep}
                      onRequestRemove={(id) => setConfirmRemoveId(id)}
                      onConfirmRemove={(id) => removeSongMutation.mutate(id)}
                      onCancelRemove={() => setConfirmRemoveId(null)}
                    />
                  ))}
                </div>
              </SortableContext>

              {createPortal(
                <DragOverlay zIndex={9999} dropAnimation={dropAnimationConfig}>
                  {activeDragTrack ? (
                    <div className="flex items-center px-3.5 py-3 rounded-xl bg-[#242424] border border-[#fa2d48] shadow-[0_20px_50px_rgba(0,0,0,0.9)] select-none">
                      <TrackRowContent
                        track={activeDragTrack}
                        index={activeDragIndex}
                        totalTracks={tracks.length}
                        originalIndex={originalIndexMap.get(activeDragTrack.id)}
                        isPlaying={previewSong?.id === activeDragTrack.id}
                        isOverlay
                      />
                    </div>
                  ) : null}
                </DragOverlay>,
                document.body
              )}
            </DndContext>
          )}
        </div>

        {/* ── 6. FOOTER CỐ ĐỊNH (MẸO KÉO THẢ HOẶC NHẮC LƯU KHI ĐÓNG) ── */}
        {confirmClose ? (
          <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <div className="flex items-center gap-2 text-xs text-amber-200">
              <AlertCircle size={16} className="text-amber-400 flex-shrink-0" />
              <span>Bạn có thay đổi thứ tự chưa lưu. Lưu lại trước khi đóng?</span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClose(false)}
                disabled={reorderMutation.isPending}
              >
                Tiếp tục sửa
              </Button>
              <Button
                type="button"
                variant="dark"
                size="sm"
                onClick={onClose}
                disabled={reorderMutation.isPending}
                className="bg-white/10 hover:bg-white/20"
              >
                Bỏ thay đổi
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={reorderMutation.isPending}
                onClick={handleSaveAndClose}
              >
                <Save size={13} /> Lưu & Đóng
              </Button>
            </div>
          </div>
        ) : (
          <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/[0.05]">
            <p className="text-[11px] text-neutral-500 flex items-center gap-1.5">
              <GripVertical size={13} className="flex-shrink-0" />
              <span>
                {tracks.length > 1
                  ? "Kéo thả (giữ sát mép trên/dưới để tự cuộn) hoặc dùng nút ↑↓ để đổi thứ tự."
                  : `${tracks.length} bài hát • ${album.albumType || "ALBUM"}`}
              </span>
            </p>

            <div className="flex items-center justify-end gap-2.5">
              {hasOrderChanged && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={reorderMutation.isPending}
                  onClick={() => reorderMutation.mutate(tracks)}
                  className="shadow-[0_4px_16px_rgba(250,45,72,0.35)]"
                >
                  <Save size={14} /> Lưu thứ tự mới
                </Button>
              )}

              <Button type="button" variant="ghost" size="sm" onClick={handleRequestClose}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default AlbumDetailModal;
