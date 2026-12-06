"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  BookmarkSimpleIcon,
  BookOpenIcon,
  CalendarIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CircleNotchIcon,
  GlobeIcon,
  GraduationCapIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  DetailResponse,
  Paper,
  WebSearchResponse,
} from "@/types/lecturer";

export default function LecturerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const name = decodeURIComponent(params.name as string);

  const [currentPage, setCurrentPage] = useState(1);
  const [webSearchExpanded, setWebSearchExpanded] = useState(false);
  const [shouldWebSearch, setShouldWebSearch] = useState(false);

  // SWR fetcher
  const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error("Gagal memuat data");
    }
    return res.json();
  };

  // SWR for lecturer details
  const detailKey = `/api/lecturers/detail?name=${encodeURIComponent(name)}&page=${currentPage}&limit=10`;
  const { data, error, isLoading } = useSWR<DetailResponse>(
    detailKey,
    fetcher,
    { revalidateOnFocus: false },
  );

  // SWR for web search (conditionally enabled)
  const webSearchKey = shouldWebSearch
    ? `/api/lecturers/web-search?name=${encodeURIComponent(name)}`
    : null;
  const {
    data: webSearchResults,
    error: webSearchError,
    isLoading: webSearchLoading,
  } = useSWR<WebSearchResponse>(webSearchKey, fetcher, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
  });

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && data && newPage <= data.pagination.totalPages) {
      setCurrentPage(newPage);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleWebSearch = () => {
    setShouldWebSearch(true);
  };

  if (isLoading) {
    return <LoadingState />;
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="mb-4"
          >
            <ArrowLeftIcon className="w-4 h-4 mr-2" />
            Kembali
          </Button>
          <Card className="p-12 text-center">
            <p className="text-destructive">
              {error?.message || "Data tidak ditemukan"}
            </p>
          </Card>
        </div>
      </div>
    );
  }

  const { lecturer, pagination } = data;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className=" border-b">
        <div className="container mx-auto px-4 py-8">
          <Button variant="ghost" size="sm" asChild className="mb-4">
            <Link href="/dosen">
              <ArrowLeftIcon className="w-4 h-4 mr-2" />
              Kembali ke Pencarian
            </Link>
          </Button>

          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <UserIcon className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-medium">
                {lecturer.name}
              </h1>
              <p className="text-muted-foreground mt-1">
                Dosen Pembimbing Skripsi S1
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sidebar - Stats */}
          <div className="space-y-6">
            {/* Stats Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Statistik</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <BookOpenIcon className="w-4 h-4" />
                    Total Skripsi
                  </span>
                  <span className="font-medium text-lg">
                    {lecturer.stats.totalPapers}
                  </span>
                </div>

                {lecturer.stats.yearRange.min &&
                  lecturer.stats.yearRange.max && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground flex items-center gap-2">
                        <CalendarIcon className="w-4 h-4" />
                        Rentang Tahun
                      </span>
                      <span className="font-medium">
                        {lecturer.stats.yearRange.min} -{" "}
                        {lecturer.stats.yearRange.max}
                      </span>
                    </div>
                  )}

                <Separator />

                <div>
                  <span className="text-muted-foreground flex items-center gap-2 mb-2">
                    <TagIcon className="w-4 h-4" />
                    Bidang Keahlian
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {lecturer.stats.subjects.map((subject) => (
                      <Badge key={subject} variant="secondary">
                        {subject}
                      </Badge>
                    ))}
                  </div>
                </div>

                {lecturer.stats.coLecturers.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <span className="text-muted-foreground flex items-center gap-2 mb-2">
                        <UsersIcon className="w-4 h-4" />
                        Dosen Bersama
                      </span>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {lecturer.stats.coLecturers.slice(0, 5).map((co) => (
                          <Badge key={co} variant="outline" className="text-xs">
                            {co}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Web Search Card */}
            <WebSearchCard
              name={lecturer.name}
              isExpanded={webSearchExpanded}
              onToggle={() => setWebSearchExpanded(!webSearchExpanded)}
              isLoading={webSearchLoading}
              results={webSearchResults ?? null}
              error={webSearchError}
              onSearch={handleWebSearch}
            />
          </div>

          {/* Main Content - Papers List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-medium">
                Daftar Skripsi yang Dibimbing
              </h2>
              <span className="text-sm text-muted-foreground">
                Halaman {pagination.page} dari {pagination.totalPages}
              </span>
            </div>

            {lecturer.papers.length > 0 ? (
              <>
                <div className="space-y-4">
                  {lecturer.papers.map((paper) => (
                    <PaperCard key={paper.id} paper={paper} />
                  ))}
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      <CaretLeftIcon className="w-4 h-4 mr-1" />
                      Sebelumnya
                    </Button>

                    <div className="flex items-center gap-1">
                      {Array.from(
                        { length: Math.min(5, pagination.totalPages) },
                        (_, i) => {
                          let pageNum: number;
                          if (pagination.totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= pagination.totalPages - 2) {
                            pageNum = pagination.totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }

                          return (
                            <Button
                              key={pageNum}
                              variant={
                                currentPage === pageNum ? "default" : "outline"
                              }
                              size="sm"
                              className="w-8 h-8 p-0"
                              onClick={() => handlePageChange(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        },
                      )}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === pagination.totalPages}
                    >
                      Selanjutnya
                      <CaretRightIcon className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <Card className="p-12 text-center">
                <BookOpenIcon className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Tidak ada skripsi ditemukan untuk dosen ini.
                </p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PaperCard({ paper }: { paper: Paper }) {
  return (
    <Card className="overflow-hidden hover:shadow-card transition-shadow">
      <CardContent className="p-5">
        <h3 className="text-lg font-medium mb-2">{paper.title}</h3>

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mb-3">
          <span className="flex items-center gap-1">
            <UserIcon className="w-3.5 h-3.5" />
            {paper.author || "Penulis tidak diketahui"}
          </span>
          {paper.publicationYear && (
            <span className="flex items-center gap-1">
              <CalendarIcon className="w-3.5 h-3.5" />
              {paper.publicationYear}
            </span>
          )}
          {paper.catalogNumber && (
            <span className="tabular-nums text-xs">{paper.catalogNumber}</span>
          )}
        </div>

        {paper.subject && (
          <div className="flex items-center gap-2 mb-3">
            <TagIcon className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-sm">{paper.subject}</span>
          </div>
        )}

        {paper.abstract && (
          <p className="text-sm text-muted-foreground line-clamp-3 mb-4">
            {paper.abstract}
          </p>
        )}

        {paper.accessLink && (
          <Button
            variant="outline"
            size="sm"
            asChild
            className="w-full sm:w-auto"
          >
            <a
              href={paper.accessLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ArrowSquareOutIcon className="w-3.5 h-3.5 mr-2" />
              Akses Skripsi
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function WebSearchCard({
  name,
  isExpanded,
  onToggle,
  isLoading,
  results,
  error,
  onSearch,
}: {
  name: string;
  isExpanded: boolean;
  onToggle: () => void;
  isLoading: boolean;
  results: WebSearchResponse | null;
  error: Error | null;
  onSearch: () => void;
}) {
  return (
    <Card className="overflow-hidden">
      {/* Header - Collapsible */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <GlobeIcon className="w-5 h-5 text-primary" />
          <span className="font-medium">Cari di Internet</span>
        </div>
        <CaretDownIcon
          className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
        />
      </button>

      {/* Content */}
      {isExpanded && (
        <CardContent className="pt-0 pb-4 px-4 border-t">
          {/* Search Button */}
          {!results && !isLoading && (
            <div className="py-4">
              <Button onClick={onSearch} className="w-full" variant="secondary">
                <GlobeIcon className="w-4 h-4 mr-2" />
                Cari "{name}" di Internet
              </Button>
              <p className="text-xs text-muted-foreground text-center mt-2">
                Mencari profil akademik SINTA, Google Scholar, dan publikasi
              </p>
            </div>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="py-8 flex flex-col items-center gap-2">
              <CircleNotchIcon className="w-6 h-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Mencari informasi dosen...
              </p>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="py-4 text-center">
              <p className="text-sm text-destructive">{error.message}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={onSearch}
                className="mt-2"
              >
                Coba Lagi
              </Button>
            </div>
          )}

          {/* Results */}
          {results && (
            <div className="space-y-4 pt-4">
              {/* Academic Profiles */}
              {results.results.academic.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <GraduationCapIcon className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">Profil Akademik</span>
                    <Badge variant="secondary" className="text-xs">
                      {results.results.academic.length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {results.results.academic.map((result) => (
                      <a
                        key={result.url}
                        href={result.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors group"
                      >
                        <ArrowSquareOutIcon className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-primary group-hover:underline line-clamp-2">
                            {result.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {(() => {
                              try {
                                return new URL(result.url).hostname;
                              } catch {
                                return result.url;
                              }
                            })()}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Publications */}
              {results.results.publications.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <BookmarkSimpleIcon className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">Publikasi</span>
                    <Badge variant="secondary" className="text-xs">
                      {results.results.publications.length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {results.results.publications.map((result) => (
                      <a
                        key={result.url}
                        href={result.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors group"
                      >
                        <ArrowSquareOutIcon className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-primary group-hover:underline line-clamp-2">
                            {result.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {(() => {
                              try {
                                return new URL(result.url).hostname;
                              } catch {
                                return result.url;
                              }
                            })()}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Other Results */}
              {results.results.other.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <GlobeIcon className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">Lainnya</span>
                    <Badge variant="secondary" className="text-xs">
                      {results.results.other.length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {results.results.other.slice(0, 3).map((result) => (
                      <a
                        key={result.url}
                        href={result.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors group"
                      >
                        <ArrowSquareOutIcon className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-primary group-hover:underline line-clamp-2">
                            {result.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {(() => {
                              try {
                                return new URL(result.url).hostname;
                              } catch {
                                return result.url;
                              }
                            })()}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* No Results */}
              {results.total === 0 && (
                <div className="py-4 text-center">
                  <GlobeIcon className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Tidak ada hasil ditemukan
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function LoadingState() {
  return (
    <div className="min-h-screen bg-background">
      <div className=" border-b">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-8 w-32 mb-4" />
          <div className="flex items-start gap-4">
            <Skeleton className="w-16 h-16 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-48" />
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-24" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-6 w-48" />
            {Array.from({ length: 3 }).map((_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton placeholders
              <Card key={i} className="p-5">
                <Skeleton className="h-6 w-full mb-2" />
                <Skeleton className="h-4 w-2/3 mb-4" />
                <Skeleton className="h-16 w-full" />
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
