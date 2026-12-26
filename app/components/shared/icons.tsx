/**
 * App icons, drawn with Hugeicons.
 * Each export wraps one Hugeicons glyph so pages can size and colour it
 * with class names, for example <Search className="h-4 w-4" />.
 */

import { forwardRef } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Add01Icon,
  Alert02Icon,
  Analytics01Icon,
  ArrowDown01Icon,
  ArrowDownRight01Icon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  BankIcon,
  BookmarkAdd01Icon,
  Building03Icon,
  Calendar03Icon,
  Call02Icon,
  Cancel01Icon,
  ChartLineData01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CloudUploadIcon,
  CodeIcon,
  Copy01Icon,
  Delete02Icon,
  DollarCircleIcon,
  Download01Icon,
  FileAddIcon,
  FileDownloadIcon,
  FileRemoveIcon,
  FloppyDiskIcon,
  Globe02Icon,
  HashtagIcon,
  ImageAdd01Icon,
  InformationCircleIcon,
  Invoice01Icon,
  Key01Icon,
  Layout01Icon,
  LayoutTemplateIcon,
  Loading03Icon,
  Location01Icon,
  LockPasswordIcon,
  Login01Icon,
  Logout01Icon,
  Mail01Icon,
  MapsIcon,
  Menu01Icon,
  PencilEdit01Icon,
  Search01Icon,
  SecurityCheckIcon,
  SentIcon,
  Settings01Icon,
  StarIcon,
  Tick02Icon,
  UserAdd01Icon,
  UserCheck01Icon,
  UserIcon,
  UserMultiple02Icon,
  ZapIcon,
} from "@hugeicons/core-free-icons";

export type IconProps = Omit<
  React.ComponentPropsWithoutRef<typeof HugeiconsIcon>,
  "icon"
>;
export type AppIcon = React.ForwardRefExoticComponent<
  IconProps & React.RefAttributes<SVGSVGElement>
>;

function icon(glyph: IconSvgElement, name: string): AppIcon {
  const Icon = forwardRef<SVGSVGElement, IconProps>(
    ({ strokeWidth = 1.75, ...props }, ref) => (
      <HugeiconsIcon
        ref={ref}
        icon={glyph}
        strokeWidth={strokeWidth}
        {...props}
      />
    ),
  );
  Icon.displayName = name;
  return Icon;
}

export const AlertTriangle = icon(Alert02Icon, "AlertTriangle");
export const ArrowDownRight = icon(ArrowDownRight01Icon, "ArrowDownRight");
export const ArrowLeft = icon(ArrowLeft02Icon, "ArrowLeft");
export const ArrowRight = icon(ArrowRight02Icon, "ArrowRight");
export const ArrowUpRight = icon(ArrowUpRight01Icon, "ArrowUpRight");
export const BarChart3 = icon(Analytics01Icon, "BarChart3");
export const BookTemplate = icon(LayoutTemplateIcon, "BookTemplate");
export const BookmarkPlus = icon(BookmarkAdd01Icon, "BookmarkPlus");
export const Building2 = icon(Building03Icon, "Building2");
export const Calendar = icon(Calendar03Icon, "Calendar");
export const Check = icon(Tick02Icon, "Check");
export const CheckCircle2 = icon(CheckmarkCircle02Icon, "CheckCircle2");
export const ChevronDown = icon(ArrowDown01Icon, "ChevronDown");
export const ChevronLeft = icon(ArrowLeft01Icon, "ChevronLeft");
export const ChevronRight = icon(ArrowRight01Icon, "ChevronRight");
export const Clock = icon(Clock01Icon, "Clock");
export const CloudUpload = icon(CloudUploadIcon, "CloudUpload");
export const Code = icon(CodeIcon, "Code");
export const Copy = icon(Copy01Icon, "Copy");
export const DollarSign = icon(DollarCircleIcon, "DollarSign");
export const Download = icon(Download01Icon, "Download");
export const FileDown = icon(FileDownloadIcon, "FileDown");
export const FilePlus2 = icon(FileAddIcon, "FilePlus2");
export const FileText = icon(Invoice01Icon, "FileText");
export const FileX2 = icon(FileRemoveIcon, "FileX2");
export const Globe = icon(Globe02Icon, "Globe");
export const Hash = icon(HashtagIcon, "Hash");
export const ImagePlus = icon(ImageAdd01Icon, "ImagePlus");
export const Info = icon(InformationCircleIcon, "Info");
export const KeyRound = icon(Key01Icon, "KeyRound");
export const Landmark = icon(BankIcon, "Landmark");
export const LayoutTemplate = icon(Layout01Icon, "LayoutTemplate");
export const LineChart = icon(ChartLineData01Icon, "LineChart");
export const Loader2 = icon(Loading03Icon, "Loader2");
export const Lock = icon(LockPasswordIcon, "Lock");
export const LogIn = icon(Login01Icon, "LogIn");
export const LogOut = icon(Logout01Icon, "LogOut");
export const Mail = icon(Mail01Icon, "Mail");
export const Map = icon(MapsIcon, "Map");
export const MapPin = icon(Location01Icon, "MapPin");
export const Menu = icon(Menu01Icon, "Menu");
export const Pencil = icon(PencilEdit01Icon, "Pencil");
export const Phone = icon(Call02Icon, "Phone");
export const Plus = icon(Add01Icon, "Plus");
export const Save = icon(FloppyDiskIcon, "Save");
export const Search = icon(Search01Icon, "Search");
export const Send = icon(SentIcon, "Send");
export const Settings2 = icon(Settings01Icon, "Settings2");
export const ShieldCheck = icon(SecurityCheckIcon, "ShieldCheck");
export const Star = icon(StarIcon, "Star");
export const Trash2 = icon(Delete02Icon, "Trash2");
export const User = icon(UserIcon, "User");
export const UserCheck = icon(UserCheck01Icon, "UserCheck");
export const UserPlus = icon(UserAdd01Icon, "UserPlus");
export const Users = icon(UserMultiple02Icon, "Users");
export const X = icon(Cancel01Icon, "X");
export const Zap = icon(ZapIcon, "Zap");
