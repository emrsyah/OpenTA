/**
 * The only place the app imports icons from. DESIGN.md §5: Phosphor only, no Lucide,
 * no sparkles / magic-wand / robot icons to mark features.
 *
 * Weights (pen boards 05a–05e):
 * - bold: default, for controls, menus, badges, toolbars
 * - fill: sidebar nav and status glyphs (pass `weight="fill"`)
 * - regular: long-form content icons when a screen asks for it (pass `weight="regular"`)
 *
 * Need a new icon? Add it to the list below. Lint blocks direct imports elsewhere.
 */
import type { IconProps } from "@phosphor-icons/react";
import {
  ArchiveIcon as PArchiveIcon,
  ArrowBendDownLeftIcon as PArrowBendDownLeftIcon,
  ArrowBendDownRightIcon as PArrowBendDownRightIcon,
  ArrowDownIcon as PArrowDownIcon,
  ArrowLeftIcon as PArrowLeftIcon,
  ArrowRightIcon as PArrowRightIcon,
  ArrowSquareOutIcon as PArrowSquareOutIcon,
  ArrowsClockwiseIcon as PArrowsClockwiseIcon,
  ArrowsDownUpIcon as PArrowsDownUpIcon,
  ArrowUpIcon as PArrowUpIcon,
  AtIcon as PAtIcon,
  BellIcon as PBellIcon,
  BookIcon as PBookIcon,
  BookmarkSimpleIcon as PBookmarkSimpleIcon,
  BookOpenIcon as PBookOpenIcon,
  BooksIcon as PBooksIcon,
  BuildingsIcon as PBuildingsIcon,
  CalendarIcon as PCalendarIcon,
  CaretDownIcon as PCaretDownIcon,
  CaretLeftIcon as PCaretLeftIcon,
  CaretRightIcon as PCaretRightIcon,
  CaretUpIcon as PCaretUpIcon,
  ChartBarIcon as PChartBarIcon,
  ChatCenteredTextIcon as PChatCenteredTextIcon,
  ChatIcon as PChatIcon,
  CheckCircleIcon as PCheckCircleIcon,
  CheckIcon as PCheckIcon,
  CircleIcon as PCircleIcon,
  CircleNotchIcon as PCircleNotchIcon,
  ClockIcon as PClockIcon,
  CompassIcon as PCompassIcon,
  CopyIcon as PCopyIcon,
  DatabaseIcon as PDatabaseIcon,
  DesktopIcon as PDesktopIcon,
  DeviceMobileIcon as PDeviceMobileIcon,
  DotOutlineIcon as PDotOutlineIcon,
  DotsThreeIcon as PDotsThreeIcon,
  DotsThreeVerticalIcon as PDotsThreeVerticalIcon,
  DownloadSimpleIcon as PDownloadSimpleIcon,
  EnvelopeIcon as PEnvelopeIcon,
  ExportIcon as PExportIcon,
  FileMagnifyingGlassIcon as PFileMagnifyingGlassIcon,
  FilesIcon as PFilesIcon,
  FileTextIcon as PFileTextIcon,
  FolderIcon as PFolderIcon,
  FolderOpenIcon as PFolderOpenIcon,
  FolderSimpleIcon as PFolderSimpleIcon,
  FunnelIcon as PFunnelIcon,
  GearIcon as PGearIcon,
  GlobeIcon as PGlobeIcon,
  GraduationCapIcon as PGraduationCapIcon,
  HashIcon as PHashIcon,
  HouseIcon as PHouseIcon,
  ImageIcon as PImageIcon,
  InfoIcon as PInfoIcon,
  KeyIcon as PKeyIcon,
  LayoutIcon as PLayoutIcon,
  LightbulbIcon as PLightbulbIcon,
  LightningIcon as PLightningIcon,
  ListChecksIcon as PListChecksIcon,
  ListIcon as PListIcon,
  MagnifyingGlassIcon as PMagnifyingGlassIcon,
  MinusIcon as PMinusIcon,
  MoonIcon as PMoonIcon,
  MusicNoteIcon as PMusicNoteIcon,
  NotePencilIcon as PNotePencilIcon,
  PaperclipIcon as PPaperclipIcon,
  PencilSimpleIcon as PPencilSimpleIcon,
  PencilSimpleLineIcon as PPencilSimpleLineIcon,
  PlugsConnectedIcon as PPlugsConnectedIcon,
  PlusIcon as PPlusIcon,
  QuotesIcon as PQuotesIcon,
  RadioButtonIcon as PRadioButtonIcon,
  SidebarSimpleIcon as PSidebarSimpleIcon,
  SignInIcon as PSignInIcon,
  SignOutIcon as PSignOutIcon,
  SlidersHorizontalIcon as PSlidersHorizontalIcon,
  SquareIcon as PSquareIcon,
  SquaresFourIcon as PSquaresFourIcon,
  StopIcon as PStopIcon,
  SunIcon as PSunIcon,
  TableIcon as PTableIcon,
  TagIcon as PTagIcon,
  TargetIcon as PTargetIcon,
  TrashIcon as PTrashIcon,
  TrayIcon as PTrayIcon,
  TreeStructureIcon as PTreeStructureIcon,
  UserCircleIcon as PUserCircleIcon,
  UserIcon as PUserIcon,
  UsersIcon as PUsersIcon,
  VideoCameraIcon as PVideoCameraIcon,
  WarningCircleIcon as PWarningCircleIcon,
  WarningIcon as PWarningIcon,
  WrenchIcon as PWrenchIcon,
  XCircleIcon as PXCircleIcon,
  XIcon as PXIcon,
} from "@phosphor-icons/react/ssr";
import type { ComponentType } from "react";

export type { IconProps };
export type IconComponent = ComponentType<IconProps>;

function bold(Base: ComponentType<IconProps>, name: string): IconComponent {
  const Icon = (props: IconProps) => <Base weight="bold" {...props} />;
  Icon.displayName = name;
  return Icon;
}

export const ArchiveIcon = bold(PArchiveIcon, "ArchiveIcon");
export const AtIcon = bold(PAtIcon, "AtIcon");
export const BooksIcon = bold(PBooksIcon, "BooksIcon");
export const DotsThreeIcon = bold(PDotsThreeIcon, "DotsThreeIcon");
export const ExportIcon = bold(PExportIcon, "ExportIcon");
export const FolderSimpleIcon = bold(PFolderSimpleIcon, "FolderSimpleIcon");
export const KeyIcon = bold(PKeyIcon, "KeyIcon");
export const MinusIcon = bold(PMinusIcon, "MinusIcon");
export const TableIcon = bold(PTableIcon, "TableIcon");
export const ArrowBendDownLeftIcon = bold(
  PArrowBendDownLeftIcon,
  "ArrowBendDownLeftIcon",
);
export const ArrowBendDownRightIcon = bold(
  PArrowBendDownRightIcon,
  "ArrowBendDownRightIcon",
);
export const ArrowDownIcon = bold(PArrowDownIcon, "ArrowDownIcon");
export const ArrowLeftIcon = bold(PArrowLeftIcon, "ArrowLeftIcon");
export const ArrowRightIcon = bold(PArrowRightIcon, "ArrowRightIcon");
export const ArrowSquareOutIcon = bold(
  PArrowSquareOutIcon,
  "ArrowSquareOutIcon",
);
export const ArrowUpIcon = bold(PArrowUpIcon, "ArrowUpIcon");
export const ArrowsClockwiseIcon = bold(
  PArrowsClockwiseIcon,
  "ArrowsClockwiseIcon",
);
export const ArrowsDownUpIcon = bold(PArrowsDownUpIcon, "ArrowsDownUpIcon");
export const BellIcon = bold(PBellIcon, "BellIcon");
export const BookIcon = bold(PBookIcon, "BookIcon");
export const BookOpenIcon = bold(PBookOpenIcon, "BookOpenIcon");
export const BookmarkSimpleIcon = bold(
  PBookmarkSimpleIcon,
  "BookmarkSimpleIcon",
);
export const BuildingsIcon = bold(PBuildingsIcon, "BuildingsIcon");
export const CalendarIcon = bold(PCalendarIcon, "CalendarIcon");
export const CaretDownIcon = bold(PCaretDownIcon, "CaretDownIcon");
export const CaretLeftIcon = bold(PCaretLeftIcon, "CaretLeftIcon");
export const CaretRightIcon = bold(PCaretRightIcon, "CaretRightIcon");
export const CaretUpIcon = bold(PCaretUpIcon, "CaretUpIcon");
export const ChartBarIcon = bold(PChartBarIcon, "ChartBarIcon");
export const ChatCenteredTextIcon = bold(
  PChatCenteredTextIcon,
  "ChatCenteredTextIcon",
);
export const ChatIcon = bold(PChatIcon, "ChatIcon");
export const CheckCircleIcon = bold(PCheckCircleIcon, "CheckCircleIcon");
export const CheckIcon = bold(PCheckIcon, "CheckIcon");
export const CircleIcon = bold(PCircleIcon, "CircleIcon");
export const CircleNotchIcon = bold(PCircleNotchIcon, "CircleNotchIcon");
export const ClockIcon = bold(PClockIcon, "ClockIcon");
export const CompassIcon = bold(PCompassIcon, "CompassIcon");
export const CopyIcon = bold(PCopyIcon, "CopyIcon");
export const DatabaseIcon = bold(PDatabaseIcon, "DatabaseIcon");
export const DesktopIcon = bold(PDesktopIcon, "DesktopIcon");
export const DotOutlineIcon = bold(PDotOutlineIcon, "DotOutlineIcon");
export const DotsThreeVerticalIcon = bold(
  PDotsThreeVerticalIcon,
  "DotsThreeVerticalIcon",
);
export const DownloadSimpleIcon = bold(
  PDownloadSimpleIcon,
  "DownloadSimpleIcon",
);
export const EnvelopeIcon = bold(PEnvelopeIcon, "EnvelopeIcon");
export const FileMagnifyingGlassIcon = bold(
  PFileMagnifyingGlassIcon,
  "FileMagnifyingGlassIcon",
);
export const FileTextIcon = bold(PFileTextIcon, "FileTextIcon");
export const FilesIcon = bold(PFilesIcon, "FilesIcon");
export const FolderIcon = bold(PFolderIcon, "FolderIcon");
export const FolderOpenIcon = bold(PFolderOpenIcon, "FolderOpenIcon");
export const FunnelIcon = bold(PFunnelIcon, "FunnelIcon");
export const GearIcon = bold(PGearIcon, "GearIcon");
export const GlobeIcon = bold(PGlobeIcon, "GlobeIcon");
export const GraduationCapIcon = bold(PGraduationCapIcon, "GraduationCapIcon");
export const HashIcon = bold(PHashIcon, "HashIcon");
export const HouseIcon = bold(PHouseIcon, "HouseIcon");
export const ImageIcon = bold(PImageIcon, "ImageIcon");
export const InfoIcon = bold(PInfoIcon, "InfoIcon");
export const LayoutIcon = bold(PLayoutIcon, "LayoutIcon");
export const LightbulbIcon = bold(PLightbulbIcon, "LightbulbIcon");
export const LightningIcon = bold(PLightningIcon, "LightningIcon");
export const ListChecksIcon = bold(PListChecksIcon, "ListChecksIcon");
export const ListIcon = bold(PListIcon, "ListIcon");
export const MagnifyingGlassIcon = bold(
  PMagnifyingGlassIcon,
  "MagnifyingGlassIcon",
);
export const MoonIcon = bold(PMoonIcon, "MoonIcon");
export const MusicNoteIcon = bold(PMusicNoteIcon, "MusicNoteIcon");
export const NotePencilIcon = bold(PNotePencilIcon, "NotePencilIcon");
export const PaperclipIcon = bold(PPaperclipIcon, "PaperclipIcon");
export const PencilSimpleIcon = bold(PPencilSimpleIcon, "PencilSimpleIcon");
export const PencilSimpleLineIcon = bold(
  PPencilSimpleLineIcon,
  "PencilSimpleLineIcon",
);
export const PlugsConnectedIcon = bold(
  PPlugsConnectedIcon,
  "PlugsConnectedIcon",
);
export const PlusIcon = bold(PPlusIcon, "PlusIcon");
export const QuotesIcon = bold(PQuotesIcon, "QuotesIcon");
export const RadioButtonIcon = bold(PRadioButtonIcon, "RadioButtonIcon");
export const SidebarSimpleIcon = bold(PSidebarSimpleIcon, "SidebarSimpleIcon");
export const SignInIcon = bold(PSignInIcon, "SignInIcon");
export const SignOutIcon = bold(PSignOutIcon, "SignOutIcon");
export const SlidersHorizontalIcon = bold(
  PSlidersHorizontalIcon,
  "SlidersHorizontalIcon",
);
export const SquareIcon = bold(PSquareIcon, "SquareIcon");
export const SquaresFourIcon = bold(PSquaresFourIcon, "SquaresFourIcon");
export const StopIcon = bold(PStopIcon, "StopIcon");
export const SunIcon = bold(PSunIcon, "SunIcon");
export const TagIcon = bold(PTagIcon, "TagIcon");
export const TargetIcon = bold(PTargetIcon, "TargetIcon");
export const TrashIcon = bold(PTrashIcon, "TrashIcon");
export const TrayIcon = bold(PTrayIcon, "TrayIcon");
export const TreeStructureIcon = bold(PTreeStructureIcon, "TreeStructureIcon");
export const UserIcon = bold(PUserIcon, "UserIcon");
export const UsersIcon = bold(PUsersIcon, "UsersIcon");
export const VideoCameraIcon = bold(PVideoCameraIcon, "VideoCameraIcon");
export const WarningCircleIcon = bold(PWarningCircleIcon, "WarningCircleIcon");
export const WarningIcon = bold(PWarningIcon, "WarningIcon");
export const WrenchIcon = bold(PWrenchIcon, "WrenchIcon");
export const XCircleIcon = bold(PXCircleIcon, "XCircleIcon");
export const XIcon = bold(PXIcon, "XIcon");

// Akun and onboarding.
export const DeviceMobileIcon = bold(PDeviceMobileIcon, "DeviceMobileIcon");
export const UserCircleIcon = bold(PUserCircleIcon, "UserCircleIcon");
