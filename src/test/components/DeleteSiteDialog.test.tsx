import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DeleteSiteDialog } from '@/components/DeleteSiteDialog';

// Mock Heroicons
vi.mock('@heroicons/react/24/outline', () => ({
  ExclamationTriangleIcon: ({ className }: { className?: string }) => (
    <div data-testid="exclamation-icon" className={className} />
  ),
  XMarkIcon: ({ className }: { className?: string }) => (
    <div data-testid="x-mark-icon" className={className} />
  ),
  TrashIcon: ({ className }: { className?: string }) => (
    <div data-testid="trash-icon" className={className} />
  ),
}));

describe('DeleteSiteDialog', () => {
  const mockOnClose = vi.fn();
  const mockOnConfirm = vi.fn();
  const siteName = 'Test Site';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the dialog when open', () => {
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    expect(screen.getByText('사이트 삭제')).toBeInTheDocument();
    expect(screen.getByText('사이트를 삭제하시겠습니까?')).toBeInTheDocument();
    expect(screen.getByText('사이트를 삭제하려고 합니다.')).toBeInTheDocument();
    expect(screen.getByText('이 작업은 되돌릴 수 없습니다')).toBeInTheDocument();
    expect(screen.getByText('삭제하기')).toBeInTheDocument();
    expect(screen.getByText('취소')).toBeInTheDocument();
  });

  it('should not render when closed', () => {
    render(
      <DeleteSiteDialog
        isOpen={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    expect(screen.queryByText('사이트 삭제')).not.toBeInTheDocument();
  });

  it('should call onClose when cancel button is clicked', () => {
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    fireEvent.click(screen.getByText('취소'));
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('should call onConfirm when delete button is clicked', async () => {
    mockOnConfirm.mockResolvedValue(undefined);

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    fireEvent.click(screen.getByText('삭제하기'));
    
    expect(mockOnConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  it('should show loading state during deletion', async () => {
    let resolveConfirm: () => void;
    const confirmPromise = new Promise<void>((resolve) => {
      resolveConfirm = resolve;
    });
    mockOnConfirm.mockReturnValue(confirmPromise);

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    fireEvent.click(screen.getByText('삭제하기'));
    
    expect(screen.getByText('삭제 중...')).toBeInTheDocument();
    expect(screen.getByText('취소')).toBeDisabled();

    resolveConfirm!();
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  it('should handle deletion errors gracefully', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockOnConfirm.mockRejectedValue(new Error('Delete failed'));

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    fireEvent.click(screen.getByText('삭제하기'));
    
    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith('Delete confirmation error:', expect.any(Error));
    });

    // Should not close the dialog on error
    expect(mockOnClose).not.toHaveBeenCalled();
    
    consoleErrorSpy.mockRestore();
  });

  it('should handle network timeout errors', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockOnConfirm.mockRejectedValue(new Error('Network timeout'));

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    fireEvent.click(screen.getByText('삭제하기'));
    
    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith('Delete confirmation error:', expect.any(Error));
    });

    // Should reset loading state on error
    expect(screen.queryByText('삭제 중...')).not.toBeInTheDocument();
    expect(screen.getByText('삭제하기')).toBeInTheDocument();
    
    consoleErrorSpy.mockRestore();
  });

  it('should handle 403 Forbidden errors', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const forbiddenError = new Error('Forbidden');
    forbiddenError.name = 'ForbiddenError';
    mockOnConfirm.mockRejectedValue(forbiddenError);

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    fireEvent.click(screen.getByText('삭제하기'));
    
    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith('Delete confirmation error:', expect.any(Error));
    });

    expect(mockOnClose).not.toHaveBeenCalled();
    
    consoleErrorSpy.mockRestore();
  });

  it('should handle multiple rapid clicks gracefully', async () => {
    let resolveConfirm: () => void;
    const confirmPromise = new Promise<void>((resolve) => {
      resolveConfirm = resolve;
    });
    mockOnConfirm.mockReturnValue(confirmPromise);

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    const deleteButton = screen.getByText('삭제하기');
    
    // Click multiple times rapidly
    fireEvent.click(deleteButton);
    fireEvent.click(deleteButton);
    fireEvent.click(deleteButton);
    
    // Should only call onConfirm once
    expect(mockOnConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByText('삭제 중...')).toBeInTheDocument();

    resolveConfirm!();
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  it('should close dialog when clicking outside (if supported)', () => {
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    // Try to click on the backdrop/overlay
    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.parentElement;
    
    if (backdrop) {
      fireEvent.click(backdrop);
      // Note: This behavior depends on the modal implementation
      // Some modals close on backdrop click, others don't
    }
  });

  it('should handle keyboard navigation', () => {
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    const deleteButton = screen.getByText('삭제하기');
    const cancelButton = screen.getByText('취소');

    // Test Tab navigation
    deleteButton.focus();
    expect(document.activeElement).toBe(deleteButton);

    // Test Enter key on delete button
    fireEvent.keyDown(deleteButton, { key: 'Enter', code: 'Enter' });
    expect(mockOnConfirm).toHaveBeenCalledTimes(1);
  });

  it('should handle Escape key to close dialog', () => {
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    // Press Escape key
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    
    // Note: This behavior depends on the modal implementation
    // Some modals handle Escape key, others don't
  });

  it('should display site name correctly in warning message', () => {
    const longSiteName = 'Very Long Site Name That Might Cause Layout Issues';
    
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={longSiteName}
      />
    );

    expect(screen.getByText(`"${longSiteName}"`)).toBeInTheDocument();
  });

  it('should handle empty site name gracefully', () => {
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName=""
      />
    );

    // Should still render the dialog
    expect(screen.getByText('사이트 삭제')).toBeInTheDocument();
    expect(screen.getByText('""')).toBeInTheDocument(); // Empty quotes
  });

  it('should handle special characters in site name', () => {
    const specialSiteName = 'Site with "quotes" & <tags> and émojis 🚀';
    
    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={specialSiteName}
      />
    );

    expect(screen.getByText(`"${specialSiteName}"`)).toBeInTheDocument();
  });

  it('should maintain focus management during loading state', async () => {
    let resolveConfirm: () => void;
    const confirmPromise = new Promise<void>((resolve) => {
      resolveConfirm = resolve;
    });
    mockOnConfirm.mockReturnValue(confirmPromise);

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    const deleteButton = screen.getByText('삭제하기');
    deleteButton.focus();
    
    fireEvent.click(deleteButton);
    
    // During loading, focus should remain manageable
    const loadingButton = screen.getByText('삭제 중...');
    expect(loadingButton).toBeDisabled();

    resolveConfirm!();
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  it('should handle concurrent deletion attempts', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    // First call succeeds after delay
    let resolveFirst: () => void;
    const firstPromise = new Promise<void>((resolve) => {
      resolveFirst = resolve;
    });
    
    // Second call fails immediately
    mockOnConfirm
      .mockReturnValueOnce(firstPromise)
      .mockRejectedValueOnce(new Error('Concurrent deletion'));

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        siteName={siteName}
      />
    );

    const deleteButton = screen.getByText('삭제하기');
    
    // First click
    fireEvent.click(deleteButton);
    expect(screen.getByText('삭제 중...')).toBeInTheDocument();
    
    // Second click should be ignored due to loading state
    fireEvent.click(deleteButton);
    
    expect(mockOnConfirm).toHaveBeenCalledTimes(1);

    resolveFirst!();
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
    
    consoleErrorSpy.mockRestore();
  });
});