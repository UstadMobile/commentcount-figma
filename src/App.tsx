/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { MessageSquare, Hash, AtSign, ExternalLink, ChevronDown, ChevronUp, Loader2, AlertCircle } from 'lucide-react';

interface FigmaUser {
  handle: string;
  img_url: string;
  id: string;
}

interface FigmaComment {
  id: string;
  file_key: string;
  parent_id: string;
  user: FigmaUser;
  created_at: string;
  resolved_at: string | null;
  message: string;
  client_meta: {
    node_id?: string;
    node_offset?: { x: number; y: number };
  } | null;
  order_id: string;
}

interface Combination {
  user: string;
  hashtag: string;
  comments: FigmaComment[];
}

export default function App() {
  const [pat, setPat] = useState('');
  const [fileKey, setFileKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [combinations, setCombinations] = useState<Combination[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const fetchComments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pat || !fileKey) return;

    setLoading(true);
    setError(null);
    setCombinations([]);
    setExpandedKeys(new Set());

    try {
      const res = await fetch(`https://api.figma.com/v1/files/${fileKey}/comments`, {
        headers: {
          'X-Figma-Token': pat,
        },
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch comments: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();
      const comments: FigmaComment[] = data.comments || [];

      const comboMap = new Map<string, Combination>();

      comments.forEach((comment) => {
        const message = comment.message || '';
        const mentions = Array.from(new Set(message.match(/@[\w.-]+/g) || []));
        const hashtags = Array.from(new Set(message.match(/#[\w.-]+/g) || []));

        mentions.forEach((mention) => {
          hashtags.forEach((hashtag) => {
            const key = `${mention.toLowerCase()} ${hashtag.toLowerCase()}`;
            if (!comboMap.has(key)) {
              comboMap.set(key, { user: mention, hashtag, comments: [] });
            }
            comboMap.get(key)!.comments.push(comment);
          });
        });
      });

      const sortedCombinations = Array.from(comboMap.values()).sort(
        (a, b) => b.comments.length - a.comments.length
      );

      setCombinations(sortedCombinations);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const getCommentLink = (comment: FigmaComment) => {
    const nodeId = comment.client_meta?.node_id;
    if (nodeId) {
      const formattedNodeId = nodeId.replace(/:/g, '-');
      return `https://www.figma.com/proto/${fileKey}?node-id=${formattedNodeId}#${comment.id}`;
    }
    return `https://www.figma.com/file/${fileKey}#${comment.id}`;
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans">
      <header className="bg-white border-b border-neutral-200 px-6 py-4 shadow-sm">
        <h1 className="text-xl font-semibold flex items-center gap-2 max-w-4xl mx-auto">
          <MessageSquare className="w-5 h-5 text-indigo-600" />
          Figma Comment Analyzer
        </h1>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-8">
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-neutral-200">
          <h2 className="text-lg font-medium mb-4">Analyze File Comments</h2>
          <form onSubmit={fetchComments} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium text-neutral-700 block">
                  Personal Access Token
                </label>
                <input
                  type="password"
                  value={pat}
                  onChange={(e) => setPat(e.target.value)}
                  placeholder="figd_..."
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-neutral-700 block">
                  Figma File Key
                </label>
                <input
                  type="text"
                  value={fileKey}
                  onChange={(e) => setFileKey(e.target.value)}
                  placeholder="e.g. aBcDeFgHiJkLmNoPqRsTuV"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || !pat || !fileKey}
              className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {loading ? 'Analyzing...' : 'Fetch Comments'}
            </button>
          </form>
        </section>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {combinations.length > 0 && (
          <section className="space-y-4">
            <h3 className="text-lg font-medium text-neutral-800">
              Found Combinations ({combinations.length})
            </h3>
            <div className="space-y-3">
              {combinations.map((combo) => {
                const key = `${combo.user.toLowerCase()} ${combo.hashtag.toLowerCase()}`;
                const isExpanded = expandedKeys.has(key);

                return (
                  <div
                    key={key}
                    className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-sm transition-all"
                  >
                    <button
                      onClick={() => toggleExpand(key)}
                      className="w-full px-5 py-4 flex items-center justify-between hover:bg-neutral-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-md font-medium text-sm">
                          <AtSign className="w-3.5 h-3.5" />
                          {combo.user.substring(1)}
                        </div>
                        <div className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-md font-medium text-sm">
                          <Hash className="w-3.5 h-3.5" />
                          {combo.hashtag.substring(1)}
                        </div>
                        <span className="ml-2 text-sm font-medium text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-full">
                          {combo.comments.length}
                        </span>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-neutral-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-neutral-400" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="border-t border-neutral-100 bg-neutral-50/50 p-4 space-y-3">
                        {combo.comments.map((comment) => (
                          <a
                            key={comment.id}
                            href={getCommentLink(comment)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block bg-white p-4 rounded-lg border border-neutral-200 hover:border-indigo-300 hover:shadow-md transition-all group"
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex items-center gap-3 mb-2">
                                {comment.user?.img_url ? (
                                  <img
                                    src={comment.user.img_url}
                                    alt={comment.user.handle}
                                    className="w-6 h-6 rounded-full"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-neutral-200 flex items-center justify-center text-xs font-medium text-neutral-600">
                                    {comment.user?.handle?.charAt(0) || '?'}
                                  </div>
                                )}
                                <span className="text-sm font-medium text-neutral-700">
                                  {comment.user?.handle || 'Unknown User'}
                                </span>
                                <span className="text-xs text-neutral-400">
                                  {new Date(comment.created_at).toLocaleDateString()}
                                </span>
                              </div>
                              <ExternalLink className="w-4 h-4 text-neutral-300 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <p className="text-sm text-neutral-600 leading-relaxed">
                              {comment.message.length > 100
                                ? `${comment.message.substring(0, 100)}...`
                                : comment.message}
                            </p>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {!loading && !error && combinations.length === 0 && fileKey && (
          <div className="text-center py-12 text-neutral-500">
            No combinations found. Try another file or check your access token.
          </div>
        )}
      </main>
    </div>
  );
}
