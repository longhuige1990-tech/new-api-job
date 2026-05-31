/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { useState, useEffect } from 'react'
import { Copy, Check, ExternalLink, Image as ImageIcon, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formatTimestampToDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { useIsAdmin } from '@/hooks/use-admin'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { StatusBadge } from '@/components/status-badge'
import { getTaskDetail } from '../api'
import { TASK_STATUS, TASK_ACTIONS } from '../constants'
import { taskStatusMapper, taskActionMapper } from '../lib/mappers'
import type { TaskLog } from '../types'

interface TaskDetailDialogProps {
  taskId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

function formatDuration(submitTime: number, finishTime?: number): string {
  if (!finishTime) return '-'
  const diff = finishTime - submitTime
  if (diff < 60) return `${diff}s`
  if (diff < 3600) {
    const mins = Math.floor(diff / 60)
    const secs = diff % 60
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
  }
  const hours = Math.floor(diff / 3600)
  const mins = Math.floor((diff % 3600) / 60)
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

function parseTaskData(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function getPlatformLabel(platform: string, t: (key: string) => string): string {
  const platformMap: Record<string, string> = {
    suno: 'Suno',
    kling: 'Kling',
    runway: 'Runway',
    hailuo: 'Hailuo',
    jimeng: 'Jimeng',
    vidu: 'Vidu',
    sora: 'Sora',
    doubao: 'Doubao',
    ali: 'Ali',
    gemini: 'Gemini',
    vertex: 'Vertex',
  }
  return platformMap[platform] || platform
}

function getActionLabel(action: string, t: (key: string) => string): string {
  const actionMap: Record<string, string> = {
    [TASK_ACTIONS.GENERATE]: 'Image Generation',
    [TASK_ACTIONS.TEXT_GENERATE]: 'Text to Image',
    [TASK_ACTIONS.FIRST_TAIL_GENERATE]: 'First/Last Frame',
    [TASK_ACTIONS.REFERENCE_GENERATE]: 'Reference Image',
    [TASK_ACTIONS.REMIX_GENERATE]: 'Remix',
    [TASK_ACTIONS.MUSIC]: 'Music',
    [TASK_ACTIONS.LYRICS]: 'Lyrics',
  }
  return actionMap[action] || action
}

function getResultUrl(task: TaskLog): string | null {
  if (task.status === TASK_STATUS.SUCCESS) {
    const data = parseTaskData(task.data)
    for (const item of data) {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>
        if (obj.image_url && typeof obj.image_url === 'string') {
          return obj.image_url
        }
        if (obj.video_url && typeof obj.video_url === 'string') {
          return obj.video_url
        }
        if (obj.audio_url && typeof obj.audio_url === 'string') {
          return obj.audio_url
        }
      }
    }
    if (task.fail_reason?.startsWith('http')) {
      return task.fail_reason
    }
  }
  return null
}

function getVideoProxyUrl(taskId: string): string {
  return `/v1/videos/${taskId}/content`
}

export function TaskDetailDialog({
  taskId,
  open,
  onOpenChange,
}: TaskDetailDialogProps) {
  const { t } = useTranslation()
  const isAdmin = useIsAdmin()
  const { copiedText, copyToClipboard } = useCopyToClipboard({ notify: false })

  const [task, setTask] = useState<TaskLog | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open && taskId) {
      setLoading(true)
      getTaskDetail(taskId, isAdmin)
        .then((res) => {
          if (res.success && res.data) {
            setTask(res.data)
          } else {
            setTask(null)
          }
        })
        .catch(() => {
          setTask(null)
        })
        .finally(() => {
          setLoading(false)
        })
    } else {
      setTask(null)
    }
  }, [open, taskId, isAdmin])

  const resultUrl = task ? getResultUrl(task) : null
  const isVideoTask =
    task &&
    (task.action === TASK_ACTIONS.GENERATE ||
      task.action === TASK_ACTIONS.TEXT_GENERATE ||
      task.action === TASK_ACTIONS.FIRST_TAIL_GENERATE ||
      task.action === TASK_ACTIONS.REFERENCE_GENERATE ||
      task.action === TASK_ACTIONS.REMIX_GENERATE)

  const viewResultUrl = isVideoTask
    ? getVideoProxyUrl(taskId)
    : resultUrl

  const duration =
    task && task.submit_time && task.finish_time
      ? formatDuration(task.submit_time, task.finish_time)
      : '-'

  const properties =
    task && task.properties
      ? typeof task.properties === 'string'
        ? (() => {
            try {
              return JSON.parse(task.properties)
            } catch {
              return null
            }
          })()
        : task.properties
      : null

  const inputContent = properties?.input || '-'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl max-sm:max-h-[calc(100dvh-1.5rem)] max-sm:w-[calc(100vw-1.5rem)] max-sm:max-w-[calc(100vw-1.5rem)] max-sm:p-4'>
        <DialogHeader className='max-sm:gap-1'>
          <DialogTitle className='flex items-center gap-2 text-base'>
            <ImageIcon className='size-5 text-muted-foreground' />
            <span>
              {t('Task Details')}
              {task && (
                <span className='text-muted-foreground font-normal text-sm'>
                  {' '}
                  · {getPlatformLabel(task.platform, t)} {task.channel_id}
                </span>
              )}
            </span>
          </DialogTitle>
          <DialogDescription className='sr-only'>
            {t('View task details and results')}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className='max-h-[70vh] min-w-0 overflow-hidden pr-2 max-sm:max-h-[calc(100dvh-7rem)] sm:pr-4'>
          {loading ? (
            <div className='flex items-center justify-center py-12'>
              <Loader2 className='size-6 animate-spin text-muted-foreground' />
            </div>
          ) : task ? (
            <div className='w-full max-w-full min-w-0 space-y-4 overflow-hidden py-1'>
              {/* Status and Progress */}
              <div className='flex items-center justify-between'>
                <StatusBadge
                  label={t(taskStatusMapper.getLabel(task.status, task.status))}
                  variant={taskStatusMapper.getVariant(task.status)}
                  size='sm'
                  copyable={false}
                />
                <div className='flex items-center gap-2'>
                  <div className='bg-muted h-2 w-32 overflow-hidden rounded-full'>
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        task.progress === '100%'
                          ? 'bg-emerald-500'
                          : 'bg-blue-500'
                      )}
                      style={{
                        width: `${parseInt(task.progress || '0', 10)}%`,
                      }}
                    />
                  </div>
                  <span className='text-muted-foreground text-xs tabular-nums'>
                    {task.progress || '0%'}
                  </span>
                </div>
              </div>

              {/* Task ID and Quota */}
              <div className='grid grid-cols-2 gap-3'>
                <div className='bg-muted/30 rounded-lg border p-3'>
                  <Label className='text-muted-foreground text-xs font-normal'>
                    {t('Task ID')}
                  </Label>
                  <div className='mt-1 flex items-center gap-1'>
                    <span className='font-mono text-xs truncate'>
                      {task.task_id}
                    </span>
                    <Button
                      variant='ghost'
                      size='sm'
                      className='h-5 w-5 shrink-0 p-0'
                      onClick={() => copyToClipboard(task.task_id)}
                    >
                      {copiedText === task.task_id ? (
                        <Check className='size-3 text-green-600' />
                      ) : (
                        <Copy className='size-3' />
                      )}
                    </Button>
                  </div>
                </div>
                <div className='bg-muted/30 rounded-lg border p-3'>
                  <Label className='text-muted-foreground text-xs font-normal'>
                    {t('Consumed Quota')}
                  </Label>
                  <div className='mt-1'>
                    <span className='font-semibold text-lg'>
                      {task.quota}
                    </span>
                  </div>
                </div>
              </div>

              {/* Result Link */}
              {viewResultUrl && (
                <div className='bg-emerald-50/50 rounded-lg border border-emerald-200 p-3 dark:bg-emerald-950/20 dark:border-emerald-900'>
                  <Label className='text-emerald-700 text-xs font-normal dark:text-emerald-400'>
                    {t('Result Link')}
                  </Label>
                  <a
                    href={viewResultUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='mt-1 flex items-center gap-1.5 text-emerald-600 text-sm hover:underline dark:text-emerald-400'
                  >
                    <ExternalLink className='size-3.5' />
                    {t('Click to view result')}
                  </a>
                </div>
              )}

              {/* Time Info */}
              <div className='bg-muted/30 rounded-lg border p-3'>
                <Label className='text-muted-foreground text-xs font-normal'>
                  {t('Time Info')}
                </Label>
                <div className='mt-2 grid grid-cols-3 gap-3'>
                  <div>
                    <span className='text-muted-foreground text-xs'>
                      {t('Submit Time')}
                    </span>
                    <p className='mt-0.5 font-mono text-xs tabular-nums'>
                      {formatTimestampToDate(task.submit_time, 'seconds')}
                    </p>
                  </div>
                  <div>
                    <span className='text-muted-foreground text-xs'>
                      {t('Start Time')}
                    </span>
                    <p className='mt-0.5 font-mono text-xs tabular-nums'>
                      {task.start_time
                        ? formatTimestampToDate(task.start_time, 'seconds')
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <span className='text-muted-foreground text-xs'>
                      {t('Finish Time')}
                    </span>
                    <p className='mt-0.5 font-mono text-xs tabular-nums'>
                      {task.finish_time
                        ? formatTimestampToDate(task.finish_time, 'seconds')
                        : '-'}
                    </p>
                  </div>
                </div>
                <div className='mt-2 border-t pt-2'>
                  <span className='text-muted-foreground text-xs'>
                    {t('Total Duration')}
                  </span>
                  <p className='mt-0.5 font-mono text-xs tabular-nums'>
                    {duration}
                  </p>
                </div>
              </div>

              {/* Model Used */}
              <div className='bg-muted/30 rounded-lg border p-3'>
                <Label className='text-muted-foreground text-xs font-normal'>
                  {t('Model Used')}
                </Label>
                <p className='mt-1 font-mono text-sm'>
                  {task.properties?.origin_model_name ||
                    task.properties?.upstream_model_name ||
                    '-'}
                </p>
              </div>

              {/* Input Content */}
              <div className='bg-muted/30 rounded-lg border p-3'>
                <Label className='text-muted-foreground text-xs font-normal'>
                  {t('Input Content')}
                </Label>
                <p className='mt-1 text-sm leading-relaxed break-words'>
                  {inputContent}
                </p>
              </div>

              {/* Request Parameters */}
              <div className='bg-muted/30 rounded-lg border p-3'>
                <Label className='text-muted-foreground text-xs font-normal'>
                  {t('Request Parameters')}
                </Label>
                <pre className='bg-background/60 mt-2 max-h-48 overflow-auto rounded border p-2.5 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap'>
                  {JSON.stringify(
                    {
                      model:
                        task.properties?.origin_model_name ||
                        task.properties?.upstream_model_name,
                      action: getActionLabel(task.action, t),
                      platform: task.platform,
                      ...(task.data && typeof task.data === 'string'
                        ? (() => {
                            try {
                              return JSON.parse(task.data)
                            } catch {
                              return {}
                            }
                          })()
                        : {}),
                    },
                    null,
                    2
                  )}
                </pre>
              </div>

              {/* Fail Reason (if failed) */}
              {task.status === TASK_STATUS.FAILURE && task.fail_reason && (
                <div className='bg-red-50/50 rounded-lg border border-red-200 p-3 dark:bg-red-950/20 dark:border-red-900'>
                  <Label className='text-red-600 text-xs font-normal dark:text-red-400'>
                    {t('Fail Reason')}
                  </Label>
                  <p className='mt-1 text-red-600 text-sm leading-relaxed break-words dark:text-red-400'>
                    {task.fail_reason}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className='flex items-center justify-center py-12'>
              <p className='text-muted-foreground text-sm'>
                {t('Task not found')}
              </p>
            </div>
          )}
        </ScrollArea>

        <div className='flex justify-center pt-2'>
          <Button
            variant='outline'
            onClick={() => onOpenChange(false)}
            className='min-w-[120px]'
          >
            {t('Close')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
